"use client";

import "leaflet/dist/leaflet.css";
import type { LatLngExpression } from "leaflet";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  CircleMarker,
  MapContainer,
  Polygon,
  Polyline,
  Popup,
  TileLayer,
  Tooltip,
  useMapEvents,
} from "react-leaflet";
import type { CaseStatus } from "@/lib/cases";
import { caseStatusLabels } from "@/lib/cases";
import { categoryLabel } from "@/lib/categories";
import { compactPeso, number } from "@/lib/format";
import type { MapArea, MapBusiness, MapCase, MapZone } from "@/lib/map-data";

const caseColors: Record<CaseStatus, string> = {
  new: "#b3261e",
  under_review: "#8a5314",
  verified: "#225263",
  forwarded: "#4b3b75",
  dismissed: "#5b6a60",
};

const zoneStyles: Record<string, { color: string; fill: string }> = {
  commercial: { color: "#b7791f", fill: "#d9a441" },
  business: { color: "#a16207", fill: "#e0b25c" },
  industrial: { color: "#475569", fill: "#94a3b8" },
  residential: { color: "#2f6b4f", fill: "#7fb397" },
  mixed: { color: "#7c5c8a", fill: "#b9a3c4" },
  other: { color: "#6b7280", fill: "#b6bcc6" },
};

type DrawHandlerProps = {
  enabled: boolean;
  onAdd: (lat: number, lng: number) => void;
};

function DrawHandler({ enabled, onAdd }: DrawHandlerProps) {
  useMapEvents({
    click(event) {
      if (enabled) onAdd(event.latlng.lat, event.latlng.lng);
    },
  });
  return null;
}

type MapCanvasProps = {
  businesses: MapBusiness[];
  cases: MapCase[];
  barangays: MapArea[];
  zones: MapZone[];
  showBusinesses: boolean;
  showCases: boolean;
  showBarangays: boolean;
  showZones: boolean;
  canDraw: boolean;
};

export function MapCanvas({
  businesses,
  cases,
  barangays,
  zones,
  showBusinesses,
  showCases,
  showBarangays,
  showZones,
  canDraw,
}: MapCanvasProps) {
  const router = useRouter();
  const [drawing, setDrawing] = useState(false);
  const [vertices, setVertices] = useState<LatLngExpression[]>([]);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addVertex = (lat: number, lng: number) => {
    setVertices((current) => [...current, [lat, lng] as LatLngExpression]);
    setError(null);
  };

  const startDrawing = () => {
    setVertices([]);
    setMessage(null);
    setError(null);
    setDrawing(true);
  };

  const stopDrawing = () => {
    setDrawing(false);
    setVertices([]);
  };

  const evaluate = async () => {
    if (vertices.length < 3) return;
    setPending(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/detections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          footprint: vertices.map((point) => {
            const [lat, lng] = point as [number, number];
            return { lat, lng };
          }),
        }),
      });
      const payload = (await response.json()) as {
        error?: string;
        case_id?: number | null;
        assessment?: { footprint_ratio?: string };
      };
      if (!response.ok) {
        throw new Error(payload.error ?? "The detection could not be evaluated.");
      }
      if (payload.case_id) {
        router.push(`/cases/${payload.case_id}`);
        return;
      }
      const ratio = Number(payload.assessment?.footprint_ratio ?? 0);
      setMessage(
        `Detection saved, but no case was opened. The measured footprint is ${ratio.toFixed(2)}× the declared area, below the configured threshold.`,
      );
      setDrawing(false);
      setVertices([]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="relative h-[72vh] min-h-[32rem] overflow-hidden rounded-sm border border-line">
      <MapContainer
        center={[15.03, 120.675]}
        zoom={13}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          maxZoom={19}
        />

        {showZones
          ? zones.flatMap((zone) =>
              zone.geometry.coordinates.map((rings, ringIndex) => {
                const style = zoneStyles[zone.kind] ?? { color: "#6b7280", fill: "#b6bcc6" };
                return (
                  <Polygon
                    key={`zone-${zone.id}-${ringIndex}`}
                    positions={rings.map((ring) =>
                      ring.map(([lng, lat]) => [lat, lng] as [number, number]),
                    )}
                    pathOptions={{
                      color: style.color,
                      weight: 1,
                      fillColor: style.fill,
                      fillOpacity: 0.12,
                      dashArray: "4 4",
                    }}
                  >
                    <Tooltip sticky>{`${zone.name} (${zone.kind})`}</Tooltip>
                  </Polygon>
                );
              }),
            )
          : null}

        {showBarangays
          ? barangays.flatMap((area) =>
              area.geometry.coordinates.map((rings, ringIndex) => (
                <Polygon
                  key={`barangay-${area.id}-${ringIndex}`}
                  positions={rings.map((ring) =>
                    ring.map(([lng, lat]) => [lat, lng] as [number, number]),
                  )}
                  pathOptions={{
                    color: "#6b7f72",
                    weight: 1.2,
                    fill: false,
                    opacity: 0.7,
                  }}
                >
                  <Tooltip sticky>{area.name}</Tooltip>
                </Polygon>
              )),
            )
          : null}

        {showBusinesses
          ? businesses.map((business) => (
              <CircleMarker
                key={`business-${business.id}`}
                center={[business.lat, business.lng]}
                radius={4}
                pathOptions={{
                  color: "#ffffff",
                  weight: 1,
                  fillColor: "#1d6b48",
                  fillOpacity: 0.9,
                }}
              >
                <Popup>
                  <div className="space-y-1 text-xs">
                    <p className="text-sm font-semibold text-ink">{business.name}</p>
                    <p className="text-muted">{categoryLabel(business.category)}</p>
                    <p className="text-muted">{business.barangay ?? "Unassigned barangay"}</p>
                    <p className="text-ink">
                      Declared: {number(business.declared_area, 1)} sqm ·{" "}
                      {compactPeso(business.gross_sales)} gross sales
                    </p>
                  </div>
                </Popup>
                <Tooltip>{business.name}</Tooltip>
              </CircleMarker>
            ))
          : null}

        {showCases
          ? cases.map((item) => (
              <CircleMarker
                key={`case-${item.id}`}
                center={[item.lat, item.lng]}
                radius={7}
                pathOptions={{
                  color: "#ffffff",
                  weight: 2,
                  fillColor: caseColors[item.status],
                  fillOpacity: 0.95,
                }}
              >
                <Popup>
                  <div className="space-y-1 text-xs">
                    <p className="text-sm font-semibold text-ink">
                      Case #{item.id} · {caseStatusLabels[item.status]}
                    </p>
                    <p className="text-muted">
                      {item.business_name ?? "No registered business within radius"}
                    </p>
                    <p className="text-ink">
                      Gap: {compactPeso(item.gap)} · Measured {number(item.measured_area, 0)} sqm vs
                      declared {number(item.declared_area, 0)} sqm
                    </p>
                    <Link
                      href={`/cases/${item.id}`}
                      className="inline-block pt-1 font-semibold text-accent underline"
                    >
                      Open case
                    </Link>
                  </div>
                </Popup>
                <Tooltip>
                  {`Case #${item.id} — ${caseStatusLabels[item.status]} — ${compactPeso(item.gap)}`}
                </Tooltip>
              </CircleMarker>
            ))
          : null}

        {vertices.length >= 2 ? (
          <Polyline
            positions={vertices}
            pathOptions={{ color: "#b3261e", weight: 2, dashArray: "4 4" }}
          />
        ) : null}

        {vertices.length >= 3 ? (
          <Polygon
            positions={vertices}
            pathOptions={{ color: "#b3261e", weight: 2, fillColor: "#b3261e", fillOpacity: 0.12 }}
          />
        ) : null}

        <DrawHandler enabled={drawing} onAdd={addVertex} />
      </MapContainer>

      <div className="absolute right-3 top-3 z-[1000] w-64 rounded-sm border border-line bg-panel/95 p-3 shadow-sm backdrop-blur">
        {canDraw ? (
          drawing ? (
            <div className="space-y-2">
              <p className="text-xs leading-5 text-muted">
                Click each corner of the structure. Add at least three points, then evaluate.
              </p>
              <p className="text-xs text-ink" role="status">
                {vertices.length} point{vertices.length === 1 ? "" : "s"} placed
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={evaluate}
                  disabled={vertices.length < 3 || pending}
                  className="min-h-9 rounded-sm bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {pending ? "Evaluating..." : "Evaluate footprint"}
                </button>
                <button
                  type="button"
                  onClick={() => setVertices((current) => current.slice(0, -1))}
                  disabled={vertices.length === 0 || pending}
                  className="min-h-9 rounded-sm border border-line px-3 py-1.5 text-xs font-semibold text-ink disabled:opacity-50"
                >
                  Undo
                </button>
                <button
                  type="button"
                  onClick={stopDrawing}
                  disabled={pending}
                  className="min-h-9 rounded-sm border border-line px-3 py-1.5 text-xs font-semibold text-ink"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs leading-5 text-muted">
                Draw a structure footprint to test it against the permit registry.
              </p>
              <button
                type="button"
                onClick={startDrawing}
                className="min-h-9 w-full rounded-sm bg-accent px-3 py-1.5 text-xs font-semibold text-accent-ink"
              >
                Draw footprint
              </button>
            </div>
          )
        ) : (
          <p className="text-xs leading-5 text-muted">
            Read-only map. Only BPLO staff can pin a detection.
          </p>
        )}

        {message ? (
          <p
            role="status"
            className="mt-2 rounded-sm border border-[#c9d8cc] bg-[#e8f0e9] px-2 py-1.5 text-xs leading-5 text-[#1d5a3a]"
          >
            {message}
          </p>
        ) : null}
        {error ? (
          <p
            role="alert"
            className="mt-2 rounded-sm border border-warn/40 bg-[#fbf1e4] px-2 py-1.5 text-xs leading-5 text-warn"
          >
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function MapLegend({ cases }: { cases: MapCase[] }) {
  const counts = cases.reduce<Record<string, number>>((accumulator, item) => {
    accumulator[item.status] = (accumulator[item.status] ?? 0) + 1;
    return accumulator;
  }, {});

  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted">
      <li className="flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#1d6b48] ring-1 ring-white" />
        Registered business
      </li>
      {(Object.keys(caseColors) as CaseStatus[]).map((status) => (
        <li key={status} className="flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full ring-1 ring-white"
            style={{ backgroundColor: caseColors[status] }}
          />
          {caseStatusLabels[status]} ({counts[status] ?? 0})
        </li>
      ))}
      <li className="flex items-center gap-2">
        <span className="inline-block h-2.5 w-2.5 rounded-sm border border-[#b7791f] bg-[#d9a441]/20" />
        Zoning (illustrative)
      </li>
      <li>
        Barangay boundaries are indicative PSA/NAMRIA 2023 polygons; tax rates follow Ordinance
        2017-033.
      </li>
    </ul>
  );
}
