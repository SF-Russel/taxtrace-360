import { sql } from "@/lib/db";
import type { CaseStatus } from "@/lib/cases";

export type MapBusiness = {
  id: number;
  name: string;
  category: string;
  lat: number;
  lng: number;
  barangay: string | null;
  declared_area: string;
  gross_sales: string;
};

export type MapCase = {
  id: number;
  status: CaseStatus;
  gap: string;
  lat: number;
  lng: number;
  business_name: string | null;
  category: string | null;
  barangay: string | null;
  measured_area: string;
  declared_area: string;
};

export type MultiPolygonGeometry = {
  type: "MultiPolygon";
  coordinates: number[][][][];
};

export type MapArea = {
  id: number;
  name: string;
  geometry: MultiPolygonGeometry;
};

export type MapZone = MapArea & { kind: string };

export type MapData = {
  businesses: MapBusiness[];
  cases: MapCase[];
  barangays: MapArea[];
  zones: MapZone[];
};

export async function getMapData(): Promise<MapData> {
  const businesses = await sql<MapBusiness[]>`
    SELECT b.id, b.name, b.category,
           ST_Y(b.geom) AS lat, ST_X(b.geom) AS lng,
           br.name AS barangay, b.declared_floor_area AS declared_area,
           b.gross_sales
    FROM businesses b
    LEFT JOIN barangays br ON br.id = b.barangay_id
    WHERE b.geom IS NOT NULL AND b.status = 'active'
    ORDER BY b.name
    LIMIT 2000
  `;

  const cases = await sql<MapCase[]>`
    SELECT c.id, c.status, c.estimated_gap AS gap,
           ST_Y(d.geom) AS lat, ST_X(d.geom) AS lng,
           b.name AS business_name, b.category AS category, br.name AS barangay,
           c.measured_floor_area AS measured_area,
           c.declared_floor_area AS declared_area
    FROM cases c
    JOIN detections d ON d.id = c.detection_id
    LEFT JOIN businesses b ON b.id = c.business_id
    LEFT JOIN barangays br ON br.id = d.barangay_id
    ORDER BY c.estimated_gap DESC
    LIMIT 1000
  `;

  const barangays = await sql<MapArea[]>`
    SELECT id, name, ST_AsGeoJSON(geom)::jsonb AS geometry
    FROM barangays
    ORDER BY name
  `;

  const zones = await sql<MapZone[]>`
    SELECT id, name, kind, ST_AsGeoJSON(geom)::jsonb AS geometry
    FROM zones
    ORDER BY name
  `;

  return { businesses, cases, barangays, zones };
}
