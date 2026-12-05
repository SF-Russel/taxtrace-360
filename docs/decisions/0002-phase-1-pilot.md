# 0002 — Phase 1 scope, tax assumptions, and keyless mapping

Date: 2026-12-05
Status: accepted for the prototype

## Context

Phase 1 must demonstrate the full loop — registry, map, detection, assessment, review — without
the city's real data, without paid imagery, and without machine learning. Everything shipped in
this phase is a fixture that must be replaceable without a schema change.

## Decisions

### Manual pinning only

Every detection is created by a BPLO staff member drawing a polygon on the map. There is no
automatic building detection, no crowdsourcing, and no model. This keeps the review question
honest: the system helps a person measure a footprint and compare it with a permit, nothing more.

### Tax math lives in Python

`services/geo/app/tax.py` owns the bracket lookup, tax computation, and gap estimate. The Next.js
app calls FastAPI rather than duplicating the formula. Decimal arithmetic and unit tests cover the
bracket boundaries, the ratio threshold, and the zero-area case.

### Provisional schedule

The seed loads a continuous schedule with a maximum marginal rate of 0.75%:

| Gross sales | Base tax | Rate on excess |
|---|---|---|
| up to 400,000 | 200 | 0.50% |
| 400,001 to 800,000 | 2,200 | 0.55% |
| 800,001 to 1,600,000 | 4,400 | 0.60% |
| 1,600,001 to 3,200,000 | 9,200 | 0.65% |
| 3,200,001 to 6,400,000 | 19,600 | 0.70% |
| 6,400,001 to 12,800,000 | 42,000 | 0.75% |
| above 12,800,000 | 90,000 | 0.75% |

These are **not** Ordinance 2017-033. The portal edits them as configuration, and the case page
labels them as provisional.

### Turnover scales with floor area

For a matched permit, `implied = declared gross sales × max(1, measured / declared area)`. A case
opens when the area ratio reaches the configured threshold (default 1.5). Below the threshold the
detection is stored but the case carries no recoverable estimate, so a non-flagged detection
cannot look like a lead.

For an unregistered structure, `implied = citywide median gross sales per square metre × measured
area`. That assumption is stored in the case rationale and shown to the reviewer.

### Review is audit-only

BPLO staff import data, pin structures, and prepare cases. Only the Treasurer's auditor changes a
case status. Transitions are `new → under_review → verified → forwarded`, with dismissal allowed
from `new`, `under_review`, and `verified`. Every transition writes a `case_events` row with the
actor and note. Final states are terminal.

### Keyless mappings

OpenStreetMap raster tiles need no key. Google Maps and Street View open as links built from
coordinates. `MAPBOX_TOKEN` and `GOOGLE_MAPS_KEY` are optional and only upgrade embedded imagery.
Nominatim provides reverse geocoding with a PostGIS cache and a barangay-polygon fallback.

## Consequences

- The prototype is reviewable on a laptop with no paid accounts.
- Replacing the provisional schedule is a data change, not a code change.
- The area-ratio assumption will over- and under-estimate individual businesses. That is why a
  human decides every case and the gap is labelled an estimate.
- Synthetic boundaries and permits must be replaced before any real taxpayer data is loaded.
