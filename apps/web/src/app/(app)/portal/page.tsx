import { requireRole } from "@/lib/authz";
import { sql } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { dateTime, number } from "@/lib/format";
import { UploadForm } from "./upload-form";
import { SettingsForm } from "./settings-form";
import { ScheduleForm, type ScheduleBracket } from "./schedule-form";
import { IncentiveCalculator } from "./incentive-calculator";

export const dynamic = "force-dynamic";

type ImportRow = {
  id: number;
  filename: string;
  uploader: string | null;
  status: string;
  total_rows: number;
  accepted_rows: number;
  rejected_rows: number;
  report: {
    row: number;
    permit_no: string;
    name: string;
    status: string;
    reasons: string[];
  }[];
  created_at: Date;
};

export default async function PortalPage() {
  const session = await requireRole(["bplo_staff"]);
  const settings = await getSettings();

  const [latestImport] = await sql<ImportRow[]>`
    SELECT i.id, i.filename, i.status, i.total_rows, i.accepted_rows, i.rejected_rows,
           i.report, i.created_at, u.name AS uploader
    FROM imports i
    LEFT JOIN users u ON u.id = i.uploaded_by
    ORDER BY i.id DESC
    LIMIT 1
  `;

  const brackets = await sql<ScheduleBracket[]>`
    SELECT b.id, b.category, b.label, b.min_gross, b.max_gross, b.base_tax, b.marginal_rate
    FROM tax_brackets b
    JOIN tax_schedules s ON s.id = b.schedule_id
    WHERE s.is_active = true
    ORDER BY b.category, b.sort
  `;

  const [counts] = await sql<{ businesses: number; cases: number }[]>`
    SELECT
      (SELECT count(*)::int FROM businesses) AS businesses,
      (SELECT count(*)::int FROM cases) AS cases
  `;

  const rejected = latestImport?.report?.filter((row) => row.status === "rejected") ?? [];

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Data</p>
        <h1 className="mt-2 font-serif text-3xl text-ink">Staff portal</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Import the permit registry, check the row-level report, and adjust the policy thresholds
          and tax schedule. Every change is attributed to the signed-in account.
        </p>
        <p className="mt-2 text-xs text-muted">
          {session.user.email} · {number(counts?.businesses ?? 0)} businesses ·{" "}
          {number(counts?.cases ?? 0)} cases
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <section aria-labelledby="upload" className="rounded-sm border border-line bg-panel p-6">
          <h2 id="upload" className="font-serif text-xl text-ink">
            Import the registry
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Accepted rows are written to the registry. Rejected rows are listed with a reason and are
            not written.
          </p>
          <div className="mt-5">
            <UploadForm />
          </div>
        </section>

        <section aria-labelledby="report" className="rounded-sm border border-line bg-panel p-6">
          <h2 id="report" className="font-serif text-xl text-ink">
            Last import
          </h2>
          {latestImport ? (
            <>
              <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
                <div>
                  <dt className="text-xs uppercase tracking-[0.12em] text-muted">Accepted</dt>
                  <dd className="mt-1 text-lg font-semibold text-ink">
                    {number(latestImport.accepted_rows)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-[0.12em] text-muted">Rejected</dt>
                  <dd className="mt-1 text-lg font-semibold text-ink">
                    {number(latestImport.rejected_rows)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs uppercase tracking-[0.12em] text-muted">Rows</dt>
                  <dd className="mt-1 text-lg font-semibold text-ink">
                    {number(latestImport.total_rows)}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 break-all text-xs text-muted">
                {latestImport.filename} · {dateTime(latestImport.created_at)} ·{" "}
                {latestImport.uploader ?? "Unknown uploader"}
              </p>

              {rejected.length > 0 ? (
                <ul className="mt-4 space-y-2">
                  {rejected.slice(0, 8).map((row) => (
                    <li
                      key={`${row.row}-${row.permit_no}`}
                      className="rounded-sm border border-warn/25 bg-[#fbf1e4] px-3 py-2 text-xs leading-5 text-warn"
                    >
                      Row {row.row}: {row.name || row.permit_no || "unnamed"} —{" "}
                      {row.reasons.join(" ")}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 rounded-sm border border-[#c9d8cc] bg-[#e8f0e9] px-3 py-2 text-xs text-[#1d5a3a]">
                  No rejected rows in the last import.
                </p>
              )}
            </>
          ) : (
            <p className="mt-4 text-sm leading-6 text-muted">
              No import has run yet. Upload a CSV to produce the first row-level report.
            </p>
          )}
        </section>
      </div>

      <section aria-labelledby="settings" className="rounded-sm border border-line bg-panel p-6">
        <h2 id="settings" className="font-serif text-xl text-ink">
          Policy settings
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          These thresholds are configuration, not code. They are recorded with the account that
          changed them.
        </p>
        <div className="mt-5 max-w-2xl">
          <SettingsForm radius={settings.crossMatchRadiusM} ratio={settings.underDeclarationRatio} />
        </div>
      </section>

      <section aria-labelledby="schedule" className="rounded-sm border border-line bg-panel p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="schedule" className="font-serif text-xl text-ink">
              Local business tax schedule
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
              Ordinance 2017-033 Section 51, one bracket table per business category. Tax is the
              base amount plus the rate applied to the excess over the bracket minimum.
            </p>
          </div>
          <p className="rounded-sm border border-[#c9d8cc] bg-[#e8f0e9] px-3 py-2 text-xs text-[#1d5a3a]">
            Source: City Ordinance No. 2017-033
          </p>
        </div>
        <div className="mt-5">
          {brackets.length > 0 ? (
            <ScheduleForm brackets={brackets} />
          ) : (
            <p className="text-sm text-muted">No active schedule is configured.</p>
          )}
        </div>
        <p className="mt-4 text-xs leading-5 text-muted">
          {brackets.length} brackets across{" "}
          {new Set(brackets.map((bracket) => bracket.category)).size} Section 51 categories.
        </p>
      </section>

      <section aria-labelledby="incentives" className="rounded-sm border border-line bg-panel p-6">
        <h2 id="incentives" className="font-serif text-xl text-ink">
          Micro-tax incentive calculator
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Estimates credits from the schedule. It is deliberately separate from case creation.
        </p>
        <div className="mt-5">
          <IncentiveCalculator />
        </div>
      </section>
    </div>
  );
}
