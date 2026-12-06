"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireRole } from "@/lib/authz";
import { prepareImport } from "@/lib/importer";

export type FormState = {
  error?: string;
  ok?: boolean;
  message?: string;
} | null;

export async function uploadRegistry(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await requireRole(["bplo_staff"]);

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return { error: "Choose a CSV file first." };
  }
  if (file.size > 5 * 1024 * 1024) {
    return { error: "The file is larger than 5 MB. Split it into smaller imports." };
  }
  if (!file.name.toLowerCase().endsWith(".csv")) {
    return { error: "Only CSV files are supported in Phase 1." };
  }

  const barangayRows = await sql<{ name: string }[]>`SELECT name FROM barangays`;
  const permitRows = await sql<{ permit_no: string }[]>`SELECT permit_no FROM businesses`;
  const barangayNames = new Set(barangayRows.map((row) => row.name));
  const existingPermitNos = new Set(permitRows.map((row) => row.permit_no));
  const registryOnly = formData.get("registryOnly") === "on";

  let prepared;
  try {
    prepared = prepareImport(await file.text(), { barangayNames, existingPermitNos }, {
      registryOnly,
    });
  } catch (error) {
    return { error: (error as Error).message };
  }

  const rejected = prepared.report.filter((row) => row.status === "rejected").length;
  const report = prepared.report.slice(0, 200);

  try {
    await sql.begin(async (transaction) => {
      const [importRow] = await transaction<{ id: number }[]>`
        INSERT INTO imports (
          filename, uploaded_by, status, total_rows, accepted_rows, rejected_rows, report
        )
        VALUES (
          ${file.name}, ${Number(session.user.id)}, 'completed',
          ${prepared.report.length}, ${prepared.accepted.length}, ${rejected},
          ${transaction.json(report)}
        )
        RETURNING id
      `;
      if (!importRow) {
        throw new Error("Import record was not created");
      }

      for (const row of prepared.accepted) {
        await transaction`
          INSERT INTO businesses (
            permit_no, name, owner_name, address, barangay_id, category, tax_category,
            declared_floor_area, gross_sales, employees, lat, lng, geom, registry_only, import_id
          )
          VALUES (
            ${row.permit_no}, ${row.name}, ${row.owner_name}, ${row.address},
            (SELECT id FROM barangays WHERE name = ${row.barangay}),
            ${row.category}, ${row.tax_category},
            ${row.declared_floor_area}, ${row.gross_sales}, ${row.employees},
            ${row.lat}, ${row.lng},
            CASE
              WHEN ${row.lat}::double precision IS NOT NULL AND ${row.lng}::double precision IS NOT NULL
              THEN ST_SetSRID(ST_Point(${row.lng}::double precision, ${row.lat}::double precision), 4326)
              ELSE NULL
            END,
            ${row.registry_only}, ${importRow.id}
          )
        `;
      }
    });
  } catch (error) {
    console.error("import failed", error);
    return { error: "The import failed while writing to the database. Nothing was saved." };
  }

  revalidatePath("/portal");
  revalidatePath("/map");
  revalidatePath("/dashboard");

  return {
    ok: true,
    message: `Imported ${prepared.accepted.length} rows, rejected ${rejected}.${
      prepared.registryOnly
        ? " Registry-only rows carry no turnover until e-BPLS data is loaded."
        : ""
    }`,
  };
}

export async function updateSettings(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await requireRole(["bplo_staff"]);

  const radius = Number(formData.get("radius"));
  const ratio = Number(formData.get("ratio"));

  if (!Number.isFinite(radius) || radius < 5 || radius > 100) {
    return { error: "Cross-match radius must be between 5 and 100 metres." };
  }
  if (!Number.isFinite(ratio) || ratio < 1.1 || ratio > 5) {
    return { error: "Under-declaration ratio must be between 1.1 and 5.0." };
  }

  await sql.begin(async (transaction) => {
    await transaction`
      INSERT INTO settings (key, value, updated_by, updated_at)
      VALUES ('cross_match_radius_m', ${transaction.json(radius)}, ${Number(session.user.id)}, now())
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
    `;
    await transaction`
      INSERT INTO settings (key, value, updated_by, updated_at)
      VALUES ('under_declaration_ratio', ${transaction.json(ratio)}, ${Number(session.user.id)}, now())
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
    `;
  });

  revalidatePath("/portal");
  revalidatePath("/map");
  return { ok: true, message: "Policy settings saved. New evaluations use them immediately." };
}

export async function updateSchedule(
  _previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await requireRole(["bplo_staff"]);

  const ids = formData.getAll("bracketId").map((value) => Number(value));
  if (ids.length === 0) {
    return { error: "No brackets to update." };
  }

  const updates: { id: number; base: number; rate: number }[] = [];
  for (const id of ids) {
    const base = Number(formData.get(`base_${id}`));
    const ratePercent = Number(formData.get(`rate_${id}`));
    if (!Number.isInteger(id) || !Number.isFinite(base) || base < 0) {
      return { error: "Base tax must be zero or more for every bracket." };
    }
    if (!Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 5) {
      return { error: "Marginal rates must be between 0% and 5%." };
    }
    updates.push({ id, base, rate: ratePercent / 100 });
  }

  await sql.begin(async (transaction) => {
    for (const update of updates) {
      await transaction`
        UPDATE tax_brackets
        SET base_tax = ${update.base}, marginal_rate = ${update.rate}
        WHERE id = ${update.id}
      `;
    }
    await transaction`
      INSERT INTO settings (key, value, updated_by, updated_at)
      VALUES ('schedule_updated_by', ${transaction.json(Number(session.user.id))}, ${Number(session.user.id)}, now())
      ON CONFLICT (key) DO UPDATE
      SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by, updated_at = now()
    `;
  });

  revalidatePath("/portal");
  return { ok: true, message: "Schedule rates saved." };
}
