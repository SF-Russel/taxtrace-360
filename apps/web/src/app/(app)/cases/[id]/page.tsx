import Link from "next/link";
import { notFound } from "next/navigation";
import { requireRole } from "@/lib/authz";
import { getCaseDetail, getCaseEvents } from "@/lib/case-data";
import { caseStatusDescriptions, nextStatuses } from "@/lib/cases";
import { categoryLabel, taxCategoryLabel } from "@/lib/categories";
import { dateTime, number, percent, peso, sizeClassLabel } from "@/lib/format";
import { StatusBadge } from "@/components/status-badge";
import { TransitionForm } from "./transition-form";

export const dynamic = "force-dynamic";

type PageProps = { params: Promise<{ id: string }> };

export default async function CaseDetailPage({ params }: PageProps) {
  const session = await requireRole(["bplo_staff", "auditor"]);
  const { id } = await params;
  const caseId = Number(id);
  if (!Number.isInteger(caseId) || caseId <= 0) notFound();

  const detail = await getCaseDetail(caseId);
  if (!detail) notFound();
  const events = await getCaseEvents(caseId);

  const canDecide = session.user.role === "auditor";
  const options = canDecide ? nextStatuses(detail.status) : [];
  const imagery = detail.rationale.imagery;
  const streetView =
    imagery?.street_view ??
    `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${detail.lat},${detail.lng}`;
  const mapLink =
    imagery?.map ?? `https://www.google.com/maps/search/?api=1&query=${detail.lat},${detail.lng}`;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/cases" className="text-xs font-semibold text-muted hover:text-ink">
          ← All cases
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">
                Case #{detail.id}
              </p>
              <StatusBadge status={detail.status} />
            </div>
            <h1 className="mt-2 font-serif text-3xl text-ink">
              {detail.business_name ?? "Unregistered structure"}
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              {detail.barangay ?? "Unassigned barangay"} ·{" "}
              {detail.category ? categoryLabel(detail.category) : "No registry category"}
              {detail.tax_category ? ` (${taxCategoryLabel(detail.tax_category)})` : ""} ·{" "}
              {detail.detection_address ?? detail.business_address ?? "No address on record"}
            </p>
          </div>
          <div className="rounded-sm border border-line bg-panel px-5 py-4 text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              Estimated gap
            </p>
            <p className="mt-1 font-serif text-3xl text-ink">{peso(detail.estimated_gap)}</p>
            <p className="mt-1 text-xs text-muted">Not a collection demand</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section aria-labelledby="comparison" className="rounded-sm border border-line bg-panel p-6">
            <h2 id="comparison" className="font-serif text-xl text-ink">
              Footprint against the registry
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">Measured</dt>
                <dd className="mt-1 text-lg font-semibold text-ink">
                  {number(detail.measured_area, 1)} sqm
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">Declared</dt>
                <dd className="mt-1 text-lg font-semibold text-ink">
                  {number(detail.declared_area, 1)} sqm
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">Ratio</dt>
                <dd className="mt-1 text-lg font-semibold text-ink">
                  {percent(detail.footprint_ratio, 0)}
                </dd>
              </div>
            </dl>
            <p className="mt-4 text-sm leading-6 text-muted">
              Size class from the measured footprint: {sizeClassLabel(detail.size_class)}.{" "}
              {detail.rationale.unregistered
                ? "No registered business sits within the cross-match radius."
                : "The nearest registry record inside the cross-match radius is listed below."}
            </p>
          </section>

          <section aria-labelledby="assessment" className="rounded-sm border border-line bg-panel p-6">
            <h2 id="assessment" className="font-serif text-xl text-ink">
              Tax assessment
            </h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[30rem] text-left text-sm">
                <tbody>
                  <Row label="Declared gross sales" value={peso(detail.declared_gross_sales)} />
                  <Row label="Implied gross sales" value={peso(detail.implied_gross_sales)} />
                  <Row label="Declared LBT" value={peso(detail.declared_tax)} />
                  <Row label="Assessed LBT" value={peso(detail.assessed_tax)} />
                  <Row label="Estimated gap" value={peso(detail.estimated_gap)} strong />
                </tbody>
              </table>
            </div>
            <p className="mt-4 rounded-sm border border-line bg-paper px-4 py-3 text-xs leading-5 text-muted">
              {detail.rationale.assumption ??
                "The pilot assumes turnover scales with floor area."}{" "}
              Schedule:{" "}
              {detail.tax_category ? taxCategoryLabel(detail.tax_category) : "services"} · bracket{" "}
              {detail.rationale.bracket || "not available"}. Rates follow Ordinance 2017-033,
              Section 51. This is an estimate for review, not a final assessment.
            </p>
          </section>

          <section aria-labelledby="evidence" className="rounded-sm border border-line bg-panel p-6">
            <h2 id="evidence" className="font-serif text-xl text-ink">
              Evidence
            </h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">Coordinates</dt>
                <dd className="mt-1 text-sm text-ink">
                  {detail.lat.toFixed(6)}, {detail.lng.toFixed(6)}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">Detected</dt>
                <dd className="mt-1 text-sm text-ink">{dateTime(detail.detection_created_at)}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">Registry record</dt>
                <dd className="mt-1 text-sm text-ink">
                  {detail.permit_no ?? "None within radius"}
                </dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-[0.12em] text-muted">Business address</dt>
                <dd className="mt-1 text-sm text-ink">
                  {detail.business_address ?? "Not on record"}
                </dd>
              </div>
            </dl>

            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={streetView}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center rounded-sm border border-line px-3 py-2 text-xs font-semibold text-ink hover:border-[#9db2a4]"
              >
                Open Street View
              </a>
              <a
                href={mapLink}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center rounded-sm border border-line px-3 py-2 text-xs font-semibold text-ink hover:border-[#9db2a4]"
              >
                Open in Google Maps
              </a>
              <Link
                href="/map"
                className="inline-flex min-h-10 items-center rounded-sm border border-line px-3 py-2 text-xs font-semibold text-ink hover:border-[#9db2a4]"
              >
                Show on city map
              </Link>
            </div>
            <p className="mt-3 text-xs leading-5 text-muted">
              These links open Google Maps in a new tab. Embedding satellite and street imagery
              inside the app needs a Mapbox token and a Google Maps key.
            </p>
          </section>

          {detail.rationale.candidates && detail.rationale.candidates.length > 0 ? (
            <section aria-labelledby="candidates" className="rounded-sm border border-line bg-panel p-6">
              <h2 id="candidates" className="font-serif text-xl text-ink">
                Cross-match candidates
              </h2>
              <ul className="mt-4 divide-y divide-line/70">
                {detail.rationale.candidates.map((candidate) => (
                  <li key={candidate.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                    <div>
                      <p className="font-semibold text-ink">{candidate.name}</p>
                      <p className="text-xs text-muted">
                        {candidate.permit_no} · {categoryLabel(candidate.category)}
                      </p>
                    </div>
                    <p className="text-xs text-muted">{candidate.distance_m} m away</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section aria-labelledby="history" className="rounded-sm border border-line bg-panel p-6">
            <h2 id="history" className="font-serif text-xl text-ink">
              Decision history
            </h2>
            <ol className="mt-4 space-y-4">
              {events.map((event) => (
                <li key={event.id} className="border-l-2 border-line pl-4">
                  <p className="text-sm font-semibold text-ink">
                    {event.from_status ? `${event.from_status.replace(/_/g, " ")} → ` : "Created as "}
                    {event.to_status.replace(/_/g, " ")}
                  </p>
                  <p className="mt-1 text-xs text-muted">
                    {dateTime(event.created_at)} · {event.actor ?? "System"}
                  </p>
                  {event.note ? (
                    <p className="mt-2 text-sm leading-6 text-ink">{event.note}</p>
                  ) : null}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-sm border border-line bg-panel p-6">
            <h2 className="font-serif text-xl text-ink">Review</h2>
            <p className="mt-2 text-sm leading-6 text-muted">
              {caseStatusDescriptions[detail.status]}
            </p>
            <div className="mt-5">
              {canDecide ? (
                <TransitionForm caseId={detail.id} current={detail.status} options={options} />
              ) : (
                <p className="text-sm leading-6 text-muted">
                  BPLO staff can prepare and read cases. Only the Treasurer&apos;s auditors can
                  change the status.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-sm border border-line bg-panel p-6">
            <h2 className="font-serif text-xl text-ink">Case record</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <SideRow label="Opened" value={dateTime(detail.created_at)} />
              <SideRow label="Last update" value={dateTime(detail.updated_at)} />
              <SideRow label="Reviewer" value={detail.reviewer ?? "Not assigned"} />
              <SideRow
                label="Decision note"
                value={detail.decision_note ?? "No note recorded"}
              />
            </dl>
          </section>

          <p className="rounded-sm border border-dashed border-line px-4 py-3 text-xs leading-5 text-muted">
            Estimated gaps are review leads, not final tax assessments. A human auditor decides
            every case.
          </p>
        </aside>
      </div>
    </div>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <tr className="border-b border-line/70 last:border-b-0">
      <th scope="row" className="py-2.5 pr-4 text-left font-normal text-muted">
        {label}
      </th>
      <td className={`py-2.5 text-right ${strong ? "font-semibold text-ink" : "text-ink"}`}>
        {value}
      </td>
    </tr>
  );
}

function SideRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs uppercase tracking-[0.12em] text-muted">{label}</dt>
      <dd className="mt-0.5 text-ink">{value}</dd>
    </div>
  );
}
