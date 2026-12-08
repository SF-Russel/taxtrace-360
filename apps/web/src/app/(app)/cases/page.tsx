import Link from "next/link";
import { requireRole } from "@/lib/authz";
import { getCasePage } from "@/lib/case-data";
import { CASE_STATUSES, caseStatusLabels, isCaseStatus } from "@/lib/cases";
import { categoryLabel } from "@/lib/categories";
import { dateTime, number, peso } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ status?: string | string[]; page?: string | string[] }>;
};

export default async function CasesPage({ searchParams }: PageProps) {
  await requireRole(["bplo_staff", "auditor"]);
  const params = await searchParams;
  const rawStatus = Array.isArray(params.status) ? params.status[0] : params.status;
  const status = rawStatus && isCaseStatus(rawStatus) ? rawStatus : undefined;
  const rawPage = Array.isArray(params.page) ? params.page[0] : params.page;
  const requestedPage = Number.parseInt(rawPage ?? "1", 10);
  const { items: cases, total, page, pageSize, pageCount } = await getCasePage(
    status,
    Number.isFinite(requestedPage) ? requestedPage : 1,
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Review</p>
          <h1 className="mt-2 font-serif text-3xl text-ink">Audit cases</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Ordered by estimated tax gap. Only the Treasurer&apos;s auditors can move a case through
            the review states.
          </p>
        </div>
        <p className="text-sm text-muted">
          {total} case{total === 1 ? "" : "s"}
          {status ? ` · ${caseStatusLabels[status]}` : ""}
          {pageCount > 1 ? ` · page ${page} of ${pageCount}` : ""}
        </p>
      </header>

      <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
        <FilterLink href="/cases" active={!status}>
          All
        </FilterLink>
        {CASE_STATUSES.map((value) => (
          <FilterLink key={value} href={`/cases?status=${value}`} active={status === value}>
            {caseStatusLabels[value]}
          </FilterLink>
        ))}
      </nav>

      <div className="overflow-x-auto rounded-sm border border-line bg-panel">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="border-b border-line bg-[#efecdf] text-xs uppercase tracking-[0.12em] text-muted">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Case</th>
              <th scope="col" className="px-4 py-3 font-semibold">Business</th>
              <th scope="col" className="px-4 py-3 font-semibold">Barangay</th>
              <th scope="col" className="px-4 py-3 font-semibold">Type</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Measured / declared</th>
              <th scope="col" className="px-4 py-3 text-right font-semibold">Estimated gap</th>
              <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              <th scope="col" className="px-4 py-3 font-semibold">Opened</th>
            </tr>
          </thead>
          <tbody>
            {cases.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-14 text-center">
                  <p className="font-serif text-lg text-ink">No cases in this state.</p>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
                    Pin a structure on the map to run the pipeline, or clear the status filter.
                  </p>
                </td>
              </tr>
            ) : (
              cases.map((item) => (
                <tr key={item.id} className="border-b border-line/70 last:border-b-0">
                  <td className="px-4 py-3">
                    <Link
                      href={`/cases/${item.id}`}
                      className="font-semibold text-accent underline-offset-2 hover:underline"
                    >
                      #{item.id}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-ink">
                    {item.business_name ?? (
                      <span className="text-warn">No registered match</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-muted">{item.barangay ?? "Unassigned"}</td>
                  <td className="px-4 py-3 text-muted">
                    {item.category ? categoryLabel(item.category) : "—"}
                  </td>
                  <td className="px-4 py-3 text-right text-ink">
                    {number(item.measured_area, 0)} / {number(item.declared_area, 0)} sqm
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-ink">
                    {peso(item.estimated_gap)}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="px-4 py-3 text-muted">{dateTime(item.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pageCount > 1 ? (
        <nav aria-label="Case pages" className="flex items-center justify-between gap-4">
          <PageLink href={pageHref(page - 1, status)} disabled={page <= 1}>
            Previous
          </PageLink>
          <p className="text-xs text-muted">
            Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
          </p>
          <PageLink href={pageHref(page + 1, status)} disabled={page >= pageCount}>
            Next
          </PageLink>
        </nav>
      ) : null}
    </div>
  );
}

function pageHref(page: number, status: string | undefined) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/cases?${query}` : "/cases";
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span className="inline-flex min-h-9 items-center rounded-sm border border-line px-3 py-1.5 text-xs font-semibold text-muted opacity-50">
        {children}
      </span>
    );
  }
  return (
    <Link
      href={href}
      className="inline-flex min-h-9 items-center rounded-sm border border-line bg-panel px-3 py-1.5 text-xs font-semibold text-ink hover:border-[#9db2a4]"
    >
      {children}
    </Link>
  );
}

function FilterLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={[
        "inline-flex min-h-9 items-center rounded-sm border px-3 py-1.5 text-xs font-semibold transition-colors",
        active
          ? "border-[#1d6b48] bg-[#1d6b48] text-white"
          : "border-line bg-panel text-ink hover:border-[#9db2a4]",
      ].join(" ")}
    >
      {children}
    </Link>
  );
}
