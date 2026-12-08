import Link from "next/link";
import { requireSession } from "@/lib/authz";
import { getAnalytics } from "@/lib/analytics";
import { listCases } from "@/lib/case-data";
import { getSettings } from "@/lib/settings";
import { compactPeso, number, peso } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await requireSession();
  const { role } = session.user;
  const [analytics, recent, settings] = await Promise.all([
    getAnalytics(),
    listCases(),
    getSettings(),
  ]);

  const topCases = recent.slice(0, 5);
  const canOpenCases = role === "bplo_staff" || role === "auditor";

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Workspace</p>
        <h1 className="mt-2 font-serif text-3xl text-ink">Good day, {session.user.name}.</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          {role === "bplo_staff"
            ? "Import the registry, pin structures on the map, and prepare cases for the auditors."
            : role === "auditor"
              ? "Review the queue, check the evidence, and record a decision on every case."
              : "Read-only view of the map and the revenue picture."}
        </p>
      </header>

      {settings.demoMode ? (
        <p className="rounded-sm border border-warn/25 bg-[#fbf1e4] px-4 py-3 text-sm text-warn">
          Demo data is loaded: permit records are synthetic. Barangay boundaries are indicative
          PSA/NAMRIA 2023 polygons, not the certified CPDCO file. Tax rates follow Ordinance
          2017-033. Replace the geography before any real assessment.
        </p>
      ) : null}

      <section aria-label="Summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Open cases" value={number(analytics.openCases)} note="New or under review" />
        <Metric
          label="Estimated gap"
          value={compactPeso(analytics.estimatedGap)}
          note={`${analytics.totalCases} total cases`}
        />
        <Metric
          label="Verified gap"
          value={compactPeso(analytics.verifiedGap)}
          note={`${analytics.verifiedCases} confirmed`}
        />
        <Metric
          label="For collection"
          value={compactPeso(analytics.forwardedGap)}
          note={`${analytics.forwardedCases} forwarded`}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <section aria-labelledby="recent" className="rounded-sm border border-line bg-panel p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="recent" className="font-serif text-xl text-ink">
              Largest estimated gaps
            </h2>
            {canOpenCases ? (
              <Link href="/cases" className="text-xs font-semibold text-accent underline">
                All cases
              </Link>
            ) : null}
          </div>
          {topCases.length === 0 ? (
            <p className="mt-4 text-sm leading-6 text-muted">
              No cases yet. Pin a structure on the map to run the pipeline.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line/70">
              {topCases.map((item) => (
                <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      {canOpenCases ? (
                        <Link
                          href={`/cases/${item.id}`}
                          className="font-semibold text-ink underline-offset-2 hover:underline"
                        >
                          #{item.id} {item.business_name ?? "Unregistered structure"}
                        </Link>
                      ) : (
                        <span className="font-semibold text-ink">
                          #{item.id} {item.business_name ?? "Unregistered structure"}
                        </span>
                      )}
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {item.barangay ?? "Unassigned"} ·{" "}
                      {number(item.measured_area, 0)} sqm measured
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-ink">{peso(item.estimated_gap)}</p>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="actions" className="space-y-3">
          <h2 id="actions" className="font-serif text-xl text-ink">
            Start here
          </h2>
          {role === "bplo_staff" ? (
            <>
              <ActionCard
                href="/map"
                title="Pin a structure"
                body="Draw a footprint, find the nearest registered business, and open a case when the gap is real."
              />
              <ActionCard
                href="/portal"
                title="Import the registry"
                body="Upload a CSV and read the row-level report before trusting the data."
              />
            </>
          ) : role === "auditor" ? (
            <>
              <ActionCard
                href="/cases"
                title="Review the queue"
                body="Cases are ordered by estimated gap. Confirm, dismiss, or forward each one."
              />
              <ActionCard
                href="/map"
                title="Check the map"
                body="See where cases cluster and compare them with the zoning overlay."
              />
            </>
          ) : (
            <>
              <ActionCard
                href="/analytics"
                title="Open the revenue dashboard"
                body="Recovered estimates, open cases, and barangay hotspots."
              />
              <ActionCard
                href="/map"
                title="Open the city map"
                body="Read-only view of businesses and flagged structures."
              />
            </>
          )}
          <p className="rounded-sm border border-dashed border-line px-4 py-3 text-xs leading-5 text-muted">
            Every case keeps its evidence, its computed gap, and the reviewer who decided it.
          </p>
        </section>
      </div>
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

function ActionCard({ href, title, body }: { href: string; title: string; body: string }) {
  return (
    <Link
      href={href}
      className="block rounded-sm border border-line bg-panel p-5 transition-colors hover:border-[#9db2a4]"
    >
      <p className="font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm leading-6 text-muted">{body}</p>
    </Link>
  );
}
