"use server";

import { revalidatePath } from "next/cache";
import { sql } from "@/lib/db";
import { requireRole } from "@/lib/authz";
import {
  canTransition,
  caseStatusLabels,
  isCaseStatus,
  type CaseStatus,
} from "@/lib/cases";

export type TransitionState = { error?: string; ok?: boolean } | null;

export async function transitionCase(
  _previous: TransitionState,
  formData: FormData,
): Promise<TransitionState> {
  const session = await requireRole(["auditor"]);

  const caseId = Number(formData.get("caseId"));
  const target = String(formData.get("status") ?? "");
  const note = String(formData.get("note") ?? "").trim();

  if (!Number.isInteger(caseId) || caseId <= 0) {
    return { error: "Invalid case." };
  }
  if (!isCaseStatus(target)) {
    return { error: "Choose a valid next status." };
  }

  const rows = await sql<{ status: CaseStatus }[]>`
    SELECT status FROM cases WHERE id = ${caseId} LIMIT 1
  `;
  const current = rows[0];
  if (!current) {
    return { error: "That case no longer exists." };
  }
  if (!canTransition(current.status, target)) {
    return {
      error: `A case cannot move from ${caseStatusLabels[current.status]} to ${caseStatusLabels[target]}.`,
    };
  }

  await sql.begin(async (transaction) => {
    await transaction`
      UPDATE cases
      SET status = ${target},
          assigned_to = ${Number(session.user.id)},
          decision_note = COALESCE(NULLIF(${note}, ''), decision_note),
          updated_at = now()
      WHERE id = ${caseId}
    `;
    await transaction`
      INSERT INTO case_events (case_id, actor_id, from_status, to_status, note)
      VALUES (${caseId}, ${Number(session.user.id)}, ${current.status}, ${target}, ${note || null})
    `;
  });

  revalidatePath("/cases");
  revalidatePath(`/cases/${caseId}`);
  revalidatePath("/dashboard");
  revalidatePath("/analytics");
  return { ok: true };
}
