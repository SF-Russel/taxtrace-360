import { caseStatusLabels, statusTone, type CaseStatus } from "@/lib/cases";

export function StatusBadge({ status }: { status: CaseStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-xs font-semibold ${statusTone[status]}`}
    >
      {caseStatusLabels[status]}
    </span>
  );
}
