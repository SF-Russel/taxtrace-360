import { auth } from "@/auth";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

type ExportRow = {
  id: number;
  status: string;
  business_name: string | null;
  permit_no: string | null;
  barangay: string | null;
  category: string | null;
  measured_area: string;
  declared_area: string;
  footprint_ratio: string;
  declared_gross_sales: string;
  implied_gross_sales: string;
  declared_tax: string;
  assessed_tax: string;
  estimated_gap: string;
  created_at: Date;
};

function cell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export async function GET() {
  const session = await auth();
  if (!session?.user) {
    return new Response("Sign in first.", { status: 401 });
  }
  if (session.user.role !== "auditor" && session.user.role !== "exec") {
    return new Response("Not allowed.", { status: 403 });
  }

  const rows = await sql<ExportRow[]>`
    SELECT c.id, c.status, b.name AS business_name, b.permit_no, br.name AS barangay,
           b.category, c.measured_floor_area AS measured_area,
           c.declared_floor_area AS declared_area, c.footprint_ratio,
           c.declared_gross_sales, c.implied_gross_sales, c.declared_tax,
           c.assessed_tax, c.estimated_gap, c.created_at
    FROM cases c
    JOIN detections d ON d.id = c.detection_id
    LEFT JOIN businesses b ON b.id = c.business_id
    LEFT JOIN barangays br ON br.id = d.barangay_id
    ORDER BY c.estimated_gap DESC
  `;

  const header = [
    "case_id",
    "status",
    "business_name",
    "permit_no",
    "barangay",
    "category",
    "measured_sqm",
    "declared_sqm",
    "footprint_ratio",
    "declared_gross_sales",
    "implied_gross_sales",
    "declared_tax",
    "assessed_tax",
    "estimated_gap",
    "opened_at",
  ];

  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.id,
        row.status,
        row.business_name,
        row.permit_no,
        row.barangay,
        row.category,
        row.measured_area,
        row.declared_area,
        row.footprint_ratio,
        row.declared_gross_sales,
        row.implied_gross_sales,
        row.declared_tax,
        row.assessed_tax,
        row.estimated_gap,
        new Date(row.created_at).toISOString(),
      ]
        .map(cell)
        .join(","),
    );
  }

  const filename = `taxtrace-cases-${new Date().toISOString().slice(0, 10)}.csv`;
  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
