import { requireSession } from "@/lib/authz";

export default async function MapPage() {
  await requireSession();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Map</p>
        <h1 className="mt-2 font-serif text-3xl text-ink">City activity map</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Registered businesses, analyst detections, and audit cases will appear here once the
          registry and boundary data are loaded.
        </p>
      </header>

      <section
        aria-label="Map placeholder"
        className="flex min-h-[24rem] items-center justify-center rounded-sm border border-dashed border-line bg-panel px-6 py-12 text-center"
      >
        <div className="max-w-md">
          <p className="font-serif text-xl text-ink">The map is not mounted yet.</p>
          <p className="mt-3 text-sm leading-6 text-muted">
            Leaflet, barangay polygons, and the zoning overlay arrive in Phase 3. This build does not
            show a decorative map in their place.
          </p>
        </div>
      </section>
    </div>
  );
}
