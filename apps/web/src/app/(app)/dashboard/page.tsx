import Link from "next/link";
import { requireSession } from "@/lib/authz";
import { roleDescriptions, roleLabels } from "@/lib/roles";

export default async function DashboardPage() {
  const session = await requireSession();
  const { role } = session.user;

  return (
    <div className="space-y-8">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Workspace</p>
        <h1 className="mt-2 font-serif text-3xl text-ink">Good day, {session.user.name}.</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          You are signed in as {roleLabels[role]}. {roleDescriptions[role]}.
        </p>
      </header>

      <section className="rounded-sm border border-line bg-panel p-6 sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-warn">Empty workspace</p>
        <h2 className="mt-3 font-serif text-2xl text-ink">No registry data has been loaded yet.</h2>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
          Phase 1 adds the permit registry importer, barangay boundaries, and the tax schedule for
          San Fernando. Until then, the map has nothing to plot and the case queue stays empty.
        </p>
        {role === "bplo_staff" ? (
          <Link
            href="/portal"
            className="mt-6 inline-flex min-h-11 items-center rounded-sm bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-colors hover:bg-[#175638]"
          >
            Open the staff portal
          </Link>
        ) : null}
      </section>

      <section aria-labelledby="wired-heading" className="space-y-4">
        <h2 id="wired-heading" className="font-serif text-xl text-ink">
          What is wired in this build
        </h2>
        <ul className="grid gap-3 sm:grid-cols-3">
          <li className="rounded-sm border border-line bg-panel p-5">
            <p className="text-sm font-semibold text-ink">Accounts and roles</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Three access roles, server-side guards, and named accounts.
            </p>
          </li>
          <li className="rounded-sm border border-line bg-panel p-5">
            <p className="text-sm font-semibold text-ink">Database foundation</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              PostgreSQL with PostGIS, one migration runner, and a repeatable seed.
            </p>
          </li>
          <li className="rounded-sm border border-line bg-panel p-5">
            <p className="text-sm font-semibold text-ink">Build and deploy path</p>
            <p className="mt-2 text-sm leading-6 text-muted">
              Docker Compose locally, GitHub Actions for checks, images ready for a host.
            </p>
          </li>
        </ul>
      </section>
    </div>
  );
}
