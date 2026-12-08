import { requireSession } from "@/lib/authz";
import { getMapData } from "@/lib/map-data";
import { MapWorkspace } from "@/components/map/map-workspace";

export const dynamic = "force-dynamic";

export default async function MapPage() {
  const session = await requireSession();
  const data = await getMapData();

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Map</p>
        <h1 className="mt-2 font-serif text-3xl text-ink">City activity map</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Registered businesses in green, audit cases in red. Barangay boundaries are indicative
          PSA/NAMRIA 2023 polygons, not the certified CPDCO file. The zoning overlay is
          illustrative and is not read by any assessment. The basemap is OpenStreetMap.
        </p>
      </header>

      <MapWorkspace data={data} role={session.user.role} />
    </div>
  );
}
