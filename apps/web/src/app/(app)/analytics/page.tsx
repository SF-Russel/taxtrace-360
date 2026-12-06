import Link from "next/link";
import { requireRole } from "@/lib/authz";
import { getAnalytics } from "@/lib/analytics";
import { caseStatusLabels, type CaseStatus } from "@/lib/cases";
import { compactPeso, number, peso } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AnalyticsPage() {
  const session = await requireRole(["auditor", "exec"]);
  const analytics = await getAnalytics();
  const maxBarangayGap = Math.max(
    1,
    ...analytics.byBarangay.map((row) => Number(row.gap)),
  );

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Reports</p>
          <h1 className="mt-2 font-serif text-3xl text-ink">Revenue dashboard</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
            Estimated gaps across the pilot, and where they cluster. Figures are review leads, not
            assessed liabilities.
          </p>
        </div>
        <a
          href="/api/analytics/export"
          className="inline-flex min-h-10 items-center rounded-sm border border-line bg-panel px-4 py-2 text-xs font-semibold text-ink hover:border-[#9db2a4]"
        >
          Export cases as CSV
        </a>
      </header>

      <section aria-label="Totals" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Estimated gap" value={peso(analytics.estimatedGap)} note="All cases" />
        <Metric label="Open cases" value={number(analytics.openCases)} note="New or under review" />
        <Metric label="Verified gap" value={peso(analytics.verifiedGap)} note="Confirmed mismatch" />
        <Metric
          label="For collection"
          value={peso(analytics.forwardedGap)}
          note={`${analytics.forwardedCases} forwarded`}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="hotspots" className="rounded-sm border border-line bg-panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="hotspots" className="font-serif text-xl text-ink">
              Barangay hotspots
            </h2>
            <p className="text-xs text-muted">Top 10 by estimated gap</p>
          </div>
          {analytics.byBarangay.length === 0 ? (
            <p className="mt-6 text-sm text-muted">No cases yet.</p>
          ) : (
            <ul className="mt-5 space-y-4">
              {analytics.byBarangay.map((row) => (
                <li key={row.name}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-semibold text-ink">{row.name}</span>
                    <span className="text-muted">
                      {compactPeso(row.gap)} · {row.count} case{row.count === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full rounded-sm bg-[#efecdf]">
                    <div
                      className="h-2 rounded-sm bg-[#1d6b48]"
                      style={{ width: `${Math.max(2, (Number(row.gap) / maxBarangayGap) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="funnel" className="rounded-sm border border-line bg-panel p-6">
          <h2 id="funnel" className="font-serif text-xl text-ink">
            Review funnel
          </h2>
          <ul className="mt-5 space-y-3">
            {analytics.byStatus.length === 0 ? (
              <li className="text-sm text-muted">No cases yet.</li>
            ) : (
              analytics.byStatus.map((row) => (
                <li
                  key={row.status}
                  className="flex items-center justify-between gap-3 border-b border-line/70 pb-3 text-sm last:border-b-0"
                >
                  <span className="text-ink">
                    {caseStatusLabels[row.status as CaseStatus] ?? row.status}
                  </span>
                  <span className="text-right">
                    <span className="font-semibold text-ink">{row.count}</span>
                    <span className="ml-2 text-xs text-muted">{compactPeso(row.gap)}</span>
                  </span>
                </li>
              ))
            )}
          </ul>
          <p className="mt-5 text-xs leading-5 text-muted">
            Dismissed cases stay in the funnel so false positives are visible, not hidden.
          </p>
        </section>
      </div>

      <section className="rounded-sm border border-line bg-panel p-6">
        <h2 className="font-serif text-xl text-ink">What the numbers mean</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="font-semibold text-ink">Estimated gap</dt>
            <dd className="mt-1 leading-6 text-muted">
              Assessed tax minus declared tax, using the Ordinance 2017-033 schedule and the
              area-ratio assumption.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">Verified gap</dt>
            <dd className="mt-1 leading-6 text-muted">
              Mismatches an auditor confirmed. Still not a collection order.
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-ink">For collection</dt>
            <dd className="mt-1 leading-6 text-muted">
              Forwarded to the Treasurer. Collections happen outside this system.
            </dd>
          </div>
        </dl>
        <p className="mt-4 text-xs leading-5 text-muted">
          Signed in as {session.user.email}. {number(analytics.dismissedCases)} dismissed case
          {analytics.dismissedCases === 1 ? "" : "s"} are excluded from verified and forwarded
          totals.
        </p>
        <Link href="/cases" className="mt-4 inline-block text-xs font-semibold text-accent underline">
          Open the case queue
        </Link>
      </section>
    </div>
  );
}

function Metric({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-sm border border-line bg-panel p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-2 font-serif text-2xl text-ink">{value}</p>
      <p className="mt-1 text-xs text-muted">{note}</p>
    </div>
  );
}
