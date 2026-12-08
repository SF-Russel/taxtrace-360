# TaxTrace-360 — project status

- Date: 2026-12-08
- Branch: `main`. Working tree holds the changes described below; not yet pushed.
- Pilot site: City of San Fernando, Pampanga
- Phase: 1 prototype. No ML, no crowdsourcing, no mobile capture, by design.

This is the working status file: what exists, what does not, what is broken, and what a
reviewer should check. It is updated as the project moves, not rewritten per release.

---

## 1. What has been done

### Foundation

- Dockerised stack: Postgres + PostGIS, FastAPI geo service, Next.js web app, Caddy in the
  production compose file.
- SQL migrations applied in order through `_migrations`, never edited once applied. `0004`
  adds a partial GiST index for matchable businesses and a `(status, gap, id)` index for the
  case queue.
- Credentials login with three roles (BPLO staff, Treasurer's auditor, executive) and
  role-gated pages and server actions.
- Login throttling: per-email and per-IP counters in process memory, 15-minute window,
  cleared on success. Single-container only — the caveat is documented in `throttle.ts`.
- Health endpoints on both services that return 503 when the database is unreachable.
- CI on every push: web lint/typecheck/test/build, Python ruff/mypy/pytest, both Docker
  builds, production compose validation. Dependabot majors for eslint, TypeScript, and
  `eslint-config-next` are ignored so the group bump cannot break the toolchain again.

### Registry and geography

- Barangay, zone, business, detection, case, case-event, settings, import, and geocode-cache
  tables with PostGIS geometry columns.
- 35 real barangay polygons from PSA/NAMRIA (2023-11-06), clipped to PSGC `0305416`, in
  `config/barangays-csfp-0305416.geojson`. Union measures 70.11 km² against the city's
  67.74 km² — within the 55–80 km² guard in the seed. These are indicative, not the CPDCO
  certified file.
- Boundaries are loaded by the seed and permit/detection points are placed with
  `ST_GeneratePoints` inside the polygon, so no point falls outside its barangay.
- `apps/web/src/lib/boundaries.test.ts` guards the boundary file: exactly 35 features, valid
  PSGC codes, the official name list, and every vertex inside the city extent.
- CSV importer with header aliases, a per-row report, duplicate detection, and validation of
  barangays, categories, amounts, and coordinates.
- Leaflet map on OpenStreetMap tiles with no API key; barangay and zoning overlays; manual
  click-to-pin and polygon drawing for BPLO staff. Map payloads are capped at 2000 businesses
  and 1000 cases so a real import cannot blow up the page.
- Cross-match of a pinned structure to the nearest active permit with `ST_DWithin`
  (default 15 m), inside the geo service. `find_candidates` now explicitly requires
  `registry_only = false AND gross_sales > 0`, so registry-only rows can never produce a
  false gap even if they are geocoded later.
- Reverse geocoding through Nominatim, cached in PostGIS, with the barangay name as fallback.

### Tax engine — Ordinance 2017-033

- The real Section 51 schedule, all ten category tables, in
  `config/tax-schedule-2017-033.json`, loaded by the seed into `tax_brackets` keyed by
  `category`.
- Brackets stored as `base + marginal_rate × excess`, which expresses every ordinance table:
  stepped brackets use rate 0, retailer tiers use a base equal to the tax at the lower bound,
  banks pay a flat 0.825%, peddlers ₱82.50.
- `tax_category` on `businesses` and `cases`; the pipeline picks the table from the business
  category and falls back to `services` when unknown.
- Assessed tax, implied turnover, and estimated gap are computed per category and written into
  the case and its rationale. The rationale records `method` (`area_ratio` or `area_median`)
  and `pil_applied: false`.

### Real registry data

- `tools/pdf_masterlist_to_csv.py` converts the city's published masterlist PDF (11,302 rows,
  five columns) into CSV with pdfplumber, with `--sample N`.
- Registry-only import mode for that file: permit key derived from business identity
  (`REG-` + SHA-1 prefix), floor area and turnover at zero, `registry_only` flag, barangay
  aliases (`Sta.` → `Santa`, `Sto.` → `Santo`, `San Pedro` → `San Pedro Cutud`,
  `Pulung Bulu` → `Pulung Bulo`, `Quebiawan` → `Quebiauan`), and the trailing `E` mapped to
  the essential-commodity bracket.
- Staff portal: upload form with a "public business masterlist" toggle, latest import report,
  policy settings, per-category schedule editor. The incentive calculator is present but
  disabled (see §3).

### Case workflow and reporting

- Case queue with status, gap, barangay, and age; server-side pagination (25 per page) so the
  list survives a real import.
- Case detail with detection, candidates, declared vs measured area, imagery links, and
  rationale citing the ordinance section and stating that the figure is an estimate.
- Enforced transitions: new → under review → verified → forwarded, with dismissal allowed up
  to verified; terminal states are final.
- Every transition writes a `case_events` row attributed to the signed-in account. There is
  no edit path that bypasses the audit trail.
- Revenue dashboard (gaps, open cases, barangay hotspots), analytics with a CSV export.
- Seed: 35 real barangays, 4 illustrative zones, 100 synthetic permits with turnover, 400 real
  registry rows, 12 detections, 12 cases across the lifecycle, all 12 evaluated.

### Documentation

- `README.md` (stack, boundary provenance and extraction commands, backup/restore rehearsal),
  `docs/data-sourcing.md` (verified sources and contacts), `docs/decisions/0001..0003`.

### Verified today

- Migration `0004` applied; stack rebuilt and reseeded.
- Seed output: 35 barangays, 500 businesses, 400 registry-only, 12 detections, 12 cases,
  12/12 evaluated. Case statuses: 8 new, 1 under review, 1 verified, 1 forwarded, 1 dismissed.
- Case math spot-check: case 3 (`retailer_other`, ₱5.995M declared vs ₱12.577M implied) gives a
  ₱108,597.61 gap.
- geo: 21 pytest passed, ruff, format, and mypy clean. web: 26 vitest passed, `tsc`, eslint,
  and `next build` clean.
- Backup/restore rehearsed: 82 KB dump in 0.9 s, restore in 1.8 s, counts matched.

---

## 2. What has not been done

### Out of scope by design (Phase 2)

- Automatic building detection from satellite imagery or ML. All pins are manual.
- Crowdsourced or resident-submitted reports.
- Mobile field capture.
- Any prediction, scoring, or ranking model beyond the declared arithmetic.

### Data still missing

| Item | Why it matters |
|---|---|
| Certified barangay boundaries and zoning from CPDCO | Current polygons are real PSA/NAMRIA geography but are indicative; a legal determination needs the city's certified file. Zoning is still synthetic. |
| Tax-bearing registry export (TIN, declared gross, capital, floor area, employees) | The public masterlist has none of it, so most rows cannot be assessed. |
| Section 52 Presumptive Income Level schedule | The legal basis for estimating turnover instead of the median-sales-per-sqm heuristic. |
| Section 54 newly started business rules | New businesses are taxed differently; the engine ignores this. |
| Incentive rules from Ordinance 2017-033 | The calculator is disabled until the actual schedule is supplied. |
| Imagery decision (Mapbox token, Google key, or links only) | No embedded satellite or Street View. |
| Deployment target and real accounts | No server, domain, TLS, or named city users. |

### Not built

- Geocoding of registry rows. They carry an address but no coordinates, so they are invisible
  on the map and never participate in cross-matching (see §3).
- Batch or offline geocoding; the only geocoder is a live, per-point Nominatim call.
- Import of the full 11,302-row masterlist (400 rows are seeded).
- Branch protection on `main` and the deployment secrets. Left off deliberately: enabling it
  on a solo-owner repo can lock the owner out until a second reviewer is added.
- Distributed login throttling (the current counters are per process, so a multi-instance
  deployment needs Redis or a database-backed counter).

---

## 3. What is failed or broken

Ranked by how much it would mislead someone using the prototype today.

1. **Registry-only rows are not on the map.** `find_candidates` excludes them explicitly now,
   which removes the false-gap risk, but 400 of 500 businesses still cannot be matched because
   they have no coordinates. The "real registry" currently improves names and barangay
   coverage only. Geocoding them later must keep the `registry_only` / `gross_sales > 0`
   guard, or a ₱0 declaration will produce enormous gaps inside the match radius.

2. **The geography is real but not certified.** The polygons now trace the actual barangays,
   so distances and labels are plausible, but they come from a public PSA/NAMRIA release, not
   the CPDCO certification. The interface says so. Do not present a gap figure as a legal
   finding until the certified file replaces `config/barangays-csfp-0305416.geojson`.

3. **The zoning overlay is decorative.** Zones are drawn on the map but no rule, tax, or case
   logic reads them. The UI labels them illustrative.

4. **Turnover estimates are heuristic.** Median gross per square metre across businesses with
   data, times measured area. With only 100 synthetic records that median is a demo artefact.
   Section 52 would replace it; it has not been obtained. Every rationale now carries
   `pil_applied: false` and says it is a heuristic.

5. **The incentive calculator is disabled.** It computes no credit until the city supplies
   the Ordinance 2017-033 incentive schedule. The module keeps the seam so enabling it is a
   data change, not a rewrite.

6. **Login throttling is in-memory.** It stops a single-instance spray but not a restart or a
   horizontally scaled deployment. Fine for the single-container pilot; not for production.

7. **Case math is demo-scale.** The 100 synthetic permits produce clean gaps; real data will
   have missing areas, mixed tax categories, and partial years the engine does not model yet.

8. **Minor:** CI warns that `actions/checkout@v4`, `setup-node@v4`, `setup-python@v5` run on a
   deprecated Node 20 runtime. Harmless today. On this host `pnpm` is not on `PATH`; the
   documented `corepack pnpm …` commands work but bare `pnpm` does not.

Not broken, but often reported as such: `/analytics` redirects a BPLO user to `/dashboard` by
design (`requireRole(["auditor", "exec"])`).

---

## 4. What needs fixing

Ordered by cost-to-value. Items 1–2 are prerequisites for showing this to the city.

1. **Obtain and load the certified boundary file.** Replace the indicative PSA/NAMRIA
   polygons with the CPDCO-certified geometry for `0305416`, keep the official 35 names and
   aliases, and re-run the seed. The boundary test and the 55–80 km² guard stay in place.
2. **Get turnover into the registry.** Either the tax-bearing export from BLPD/CTO or a
   Section 52 PIL lookup. Until then, every case states plainly that the estimate is
   heuristic.
3. **Geocode registry addresses** with a local cache and rate limiting, keeping the
   `registry_only` / `gross_sales > 0` exclusion from cross-matching intact.
4. **Wire zoning into the assessment** or drop the overlay from the UI. A displayed layer that
   affects nothing is a credibility risk with reviewers.
5. **Model Section 52 and Section 54** once the schedules are in hand, and replace
   `median_gross_per_sqm` with the PIL lookup.
6. **Harden for sharing**: move throttling counters out of process, enable branch protection
   once a second reviewer exists, and replace the shared demo password with named accounts.
7. **Scale the read paths further**: bbox or clustering for the map, and an index review once
   the real boundary file and a full registry are loaded.

---

## 5. What is needed for checking

### Environment

```bash
docker compose up -d --build
docker compose ps                      # db, geo, web all healthy
# if the database volume is fresh:
docker compose exec web node apps/web/scripts/migrate.mjs
docker compose exec web node apps/web/scripts/seed.mjs
```

Expected seed output: 35 barangays, 500 businesses, 400 registry-only, 12 detections,
12 cases, 12/12 evaluated.

### Accounts

| Email | Role | Password |
|---|---|---|
| `bplo@csfp.gov.ph` | BPLO staff | `TaxTraceDev!2026` |
| `auditor@csfp.gov.ph` | Auditor | `TaxTraceDev!2026` |
| `exec@csfp.gov.ph` | Executive, read-only | `TaxTraceDev!2026` |

Password comes from `SEED_PASSWORD` in `.env`. Change it before any shared demo.

### Checks a reviewer should run

| Check | Expected |
|---|---|
| Sign in as BPLO, open `/portal` | Ordinance 2017-033 heading, ten category groups, bracket counts (146 total), masterlist checkbox on the upload form, incentive calculator disabled with a pending-source note |
| Expand "Retailers, other" | Three brackets: ≤₱50,000 at ₱0 (barangay), ₱50,000.01–₱400,000 at ₱1,650 + 3.30%, above ₱400,000 at ₱13,200 + 1.65% |
| Upload `apps/web/scripts/fixtures/csfp-business-masterlist-sample.csv` with the masterlist box ticked | 400 accepted, 0 rejected, message names the registry-only mode |
| Upload the same file without the box | Upload fails with "Missing required columns", proving strict mode still guards assessable imports |
| Open `/map` | 100 green businesses + 12 red cases inside the PSA/NAMRIA barangays; legend says boundaries are indicative and zoning is illustrative |
| Open `/cases`, page through | 25 per page, pager shows the right page count |
| Open any case | Declared vs measured area, candidate list, gap, ordinance category label, imagery links, transition buttons valid for its status, rationale with `pil_applied: false` |
| Try an invalid transition (e.g. forwarded → new) | Rejected server-side, not just hidden in the UI |
| Open `/analytics` as auditor/exec | Totals, barangay hotspots, CSV export downloads |
| Open `/analytics` as BPLO | Redirect to `/dashboard` (by design) |
| Fail a login six times | Blocked with a retry delay instead of unlimited attempts |
| `docker exec taxtrace-db-1 psql -U taxtrace -d taxtrace -c "SELECT status,count(*) FROM cases GROUP BY 1"` | 8 new, 1 under review, 1 verified, 1 forwarded, 1 dismissed |

### Automated checks

```bash
# web
cd apps/web
./node_modules/.bin/vitest.cmd run      # 26 passed
./node_modules/.bin/tsc.cmd --noEmit
./node_modules/.bin/eslint.cmd .
./node_modules/.bin/next.cmd build

# geo
cd services/geo
.venv/Scripts/python.exe -m pytest -q   # 21 passed
.venv/Scripts/python.exe -m ruff check app tests
.venv/Scripts/python.exe -m ruff format --check app tests
.venv/Scripts/python.exe -m mypy app
```

### Facts to verify rather than trust

- The 146 bracket figures against Ordinance 2017-033 pages 21–28. Spot-check three category
  tables against the PDF before quoting the engine "as the ordinance".
- One worked example: ₱1,000,000 other-commodity retailer → ₱13,200 + 1.65% × ₱600,000 =
  ₱23,100. A ₱1,000,000 essential-commodity retailer → ₱6,600 + 0.83% × ₱600,000 = ₱11,580.
- That the 400 imported rows really match the published PDF rows they claim to.
- That the 35 polygons match the CPDCO certified boundary, vertex for vertex, once supplied.

---

## 6. What is to continue

In order. Step 1 unblocks the legal use of the map.

1. **Obtain the CPDCO certified boundary file** and replace the indicative polygons. Re-run
   the seed and boundary tests.
2. **Request the tax-bearing registry export and the Section 52 PIL schedule** from BLPD/CTO,
   using `docs/data-sourcing.md` as the request text. Import a real sample when it arrives.
3. **Model Section 52 and Section 54** in the tax engine once the schedules are in hand, and
   replace `median_gross_per_sqm` with the PIL lookup.
4. **Decide the registry-only end state**: keep them for name/address resolution, then geocode
   them in batch once turnover exists, always excluding them from cross-matching until then.
5. **Resolve zoning**: wire it into the assessment or remove it from the UI.
6. **Harden for sharing**: distributed throttling, branch protection, a reviewed
   backup/restore (already rehearsed), and a named account list instead of the shared demo
   password.
7. **Run the pilot**: 20–40 real detections reviewed by an actual auditor, then compare the
   estimated gaps with the Treasurer's own numbers. That comparison, not more features, is
   what decides whether Phase 1 worked.
8. Only after that: Phase 2 (automatic detection, crowdsourcing, mobile capture) as a separate
   decision record.

### Definition of done for Phase 1 acceptance

- Certified boundaries loaded and the map positions are real.
- Every case states its tax category, its bracket, and its assumption.
- An auditor can take a detection from pin to forwarded decision without leaving the app and
  without any number changing silently.
- The gap figures differ from the Treasurer's own computations only where the assumption
  differs, and that difference is explainable in one sentence.
