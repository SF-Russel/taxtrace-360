import { requireRole } from "@/lib/authz";

export default async function PortalPage() {
  const session = await requireRole(["bplo_staff"]);

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Data</p>
        <h1 className="mt-2 font-serif text-3xl text-ink">Staff portal</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Upload the permit registry, check the import report, and maintain the tax schedule,
          barangay boundaries, and zoning overlay for the city.
        </p>
      </header>

      <section className="rounded-sm border border-line bg-panel p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
          Signed in as
        </p>
        <p className="mt-2 text-sm font-semibold text-ink">{session.user.email}</p>
        <p className="mt-1 text-sm text-muted">
          Registry upload and schedule editing are built in Phase 1.
        </p>
      </section>

      <section className="rounded-sm border border-dashed border-line px-6 py-10 text-center">
        <p className="font-serif text-lg text-ink">No imports yet.</p>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted">
          The upload control is deliberately absent until the importer exists. A button that cannot
          import a file would be a dead control.
        </p>
      </section>
    </div>
  );
}
