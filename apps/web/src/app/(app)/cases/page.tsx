import { requireRole } from "@/lib/authz";

export default async function CasesPage() {
  await requireRole(["bplo_staff", "auditor"]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Review</p>
          <h1 className="mt-2 font-serif text-3xl text-ink">Audit cases</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Cases are ordered by estimated tax gap. Every decision is recorded against the reviewer
            who made it.
          </p>
        </div>
        <p className="text-sm text-muted">0 open cases</p>
      </header>

      <div className="overflow-hidden rounded-sm border border-line bg-panel">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-[#efecdf] text-xs uppercase tracking-[0.12em] text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">
                Case
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Barangay
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Type
              </th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">
                Estimated gap
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Status
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={5} className="px-4 py-14 text-center">
                <p className="font-serif text-lg text-ink">No cases yet.</p>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
                  A case appears after an analyst pins a structure and the pipeline finds a registry
                  mismatch. Case creation starts in Phase 2.
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
