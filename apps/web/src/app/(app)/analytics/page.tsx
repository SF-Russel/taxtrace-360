import { requireRole } from "@/lib/authz";

export default async function AnalyticsPage() {
  await requireRole(["auditor", "exec"]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Reports</p>
        <h1 className="mt-2 font-serif text-3xl text-ink">Revenue dashboard</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Recovered estimates, open cases, and barangay hotspots. Read-only for executives.
        </p>
      </header>

      <section className="rounded-sm border border-line bg-panel p-8">
        <p className="font-serif text-xl text-ink">Nothing to report yet.</p>
        <p className="mt-3 max-w-xl text-sm leading-6 text-muted">
          The dashboard needs at least one imported registry and one decided case before it can show
          a number. Charts arrive in Phase 4.
        </p>
      </section>
    </div>
  );
}
