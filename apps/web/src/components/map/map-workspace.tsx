"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { CASE_STATUSES, caseStatusLabels } from "@/lib/cases";
import { CATEGORY_OPTIONS } from "@/lib/categories";
import type { MapData } from "@/lib/map-data";
import type { Role } from "@/lib/roles";

const MapCanvas = dynamic(
  () => import("@/components/map/map-canvas").then((module) => module.MapCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[72vh] min-h-[32rem] items-center justify-center rounded-sm border border-line bg-panel">
        <p className="text-sm text-muted">Loading the map…</p>
      </div>
    ),
  },
);

const MapLegend = dynamic(
  () => import("@/components/map/map-canvas").then((module) => module.MapLegend),
  { ssr: false },
);

type MapWorkspaceProps = {
  data: MapData;
  role: Role;
};

export function MapWorkspace({ data, role }: MapWorkspaceProps) {
  const [barangay, setBarangay] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [showBusinesses, setShowBusinesses] = useState(true);
  const [showCases, setShowCases] = useState(true);
  const [showBarangays, setShowBarangays] = useState(true);
  const [showZones, setShowZones] = useState(true);

  const businesses = useMemo(
    () =>
      data.businesses.filter(
        (business) =>
          (!barangay || business.barangay === barangay) &&
          (!category || business.category === category),
      ),
    [data.businesses, barangay, category],
  );

  const cases = useMemo(
    () =>
      data.cases.filter(
        (item) =>
          (!barangay || item.barangay === barangay) &&
          (!category || item.category === category) &&
          (!status || item.status === status),
      ),
    [data.cases, barangay, category, status],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 rounded-sm border border-line bg-panel p-4">
        <label className="min-w-40 flex-1 text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Barangay
          </span>
          <select
            value={barangay}
            onChange={(event) => setBarangay(event.target.value)}
            className="min-h-11 w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink"
          >
            <option value="">All barangays</option>
            {data.barangays.map((area) => (
              <option key={area.id} value={area.name}>
                {area.name}
              </option>
            ))}
          </select>
        </label>

        <label className="min-w-40 flex-1 text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Business type
          </span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="min-h-11 w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink"
          >
            <option value="">All types</option>
            {CATEGORY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>

        <label className="min-w-40 flex-1 text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Case status
          </span>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="min-h-11 w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink"
          >
            <option value="">All statuses</option>
            {CASE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {caseStatusLabels[value]}
              </option>
            ))}
          </select>
        </label>

        <fieldset className="flex flex-wrap gap-3 pb-1">
          <legend className="mb-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Layers
          </legend>
          <LayerToggle label="Businesses" checked={showBusinesses} onChange={setShowBusinesses} />
          <LayerToggle label="Cases" checked={showCases} onChange={setShowCases} />
          <LayerToggle label="Barangays" checked={showBarangays} onChange={setShowBarangays} />
          <LayerToggle label="Zoning" checked={showZones} onChange={setShowZones} />
        </fieldset>
      </div>

      <MapCanvas
        businesses={businesses}
        cases={cases}
        barangays={data.barangays}
        zones={data.zones}
        showBusinesses={showBusinesses}
        showCases={showCases}
        showBarangays={showBarangays}
        showZones={showZones}
        canDraw={role === "bplo_staff"}
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <MapLegend cases={cases} />
        <p className="text-xs text-muted">
          {businesses.length} businesses · {cases.length} cases shown
        </p>
      </div>
    </div>
  );
}

function LayerToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex min-h-9 items-center gap-2 text-xs text-ink">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-[#1d6b48]"
      />
      {label}
    </label>
  );
}
