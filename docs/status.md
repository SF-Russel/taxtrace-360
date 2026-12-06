# TaxTrace-360 — project status

- Date: 2026-12-06
- Branch: `main`. This file is committed together with the stale-copy fixes noted in §3.
- Pilot site: City of San Fernando, Pampanga
- Phase: 1 prototype. No ML, no crowdsourcing, no mobile capture, by design.

This is the working status file: what exists, what does not, what is broken, and what a
reviewer should check. It is updated as the project moves, not rewritten per release.

---

## 1. What has been done

### Foundation

- Dockerised stack: Postgres + PostGIS, FastAPI geo service, Next.js web app, Caddy in the
  production compose file.
- SQL migrations applied in order through `_migrations`, never edited once applied.
- Credentials login with three roles (BPLO staff, Treasurer's auditor, executive) and
  role-gated pages and server actions.
- Health endpoints on both services that return 503 when the database is unreachable.
- CI on every push: web lint/typecheck/test/build, Python ruff/mypy/pytest, both Docker
  builds, production compose validation.

### Registry and geography

- Barangay, zone, business, detection, case, case-event, settings, import, and geocode-cache
  tables with PostGIS geometry columns.
- CSV importer with header aliases, a per-row report, duplicate detection, and validation of
  barangays, categories, amounts, and coordinates.
- Leaflet map on OpenStreetMap tiles with no API key; barangay and zoning overlays; manual
  click-to-pin and polygon drawing for BPLO staff.
- Cross-match of a pinned structure to the nearest active permit with `ST_DWithin`
  (default 15 m), inside the geo service.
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
  the case and its rationale.

### Real registry data

- `tools/pdf_masterlist_to_csv.py` converts the city's published masterlist PDF (11,302 rows,
  five columns) into CSV with pdfplumber, with `--sample N`.
- Registry-only import mode for that file: permit key derived from business identity
  (`REG-` + SHA-1 prefix), floor area and turnover at zero, `registry_only` flag, barangay
  aliases (`Sta.` → `Santa`, `Sto.` → `Santo`, `San Pedro` → `San Pedro Cutud`),
  `Pulung Bulu` → `Pulung Bulo`), and the trailing `E` mapped to the essential-commodity
  bracket.
- Staff portal: upload form with a "public business masterlist" toggle, latest import report,
  policy settings, per-category schedule editor, incentive calculator.

### Case workflow and reporting

- Case queue with status, gap, barangay, and age; case detail with detection, candidates,
  declared vs measured area, imagery links, and rationale.
- Enforced transitions: new → under review → verified → forwarded, with dismissal allowed up
  to verified; terminal states are final.
- Every transition writes a `case_events` row attributed to the signed-in account. There is
  no edit path that bypasses the audit trail.
- Revenue dashboard (gaps, open cases, barangay hotspots), analytics with a CSV export.
- Seed: 35 barangays, 4 zones, 100 synthetic permits with turnover, 400 real registry rows,
  12 detections, 12 cases across the lifecycle, all 12 evaluated.

### Documentation

- `README.md`, `docs/data-sourcing.md` (verified sources and contacts),
  `docs/decisions/0001..0003` (foundation, pilot, ordinance schedule).

### Verified today

- Migration `0003` applied, stack rebuilt and reseeded.
- 500 businesses (100 assessable + 400 registry-only), 12 cases, 12/12 evaluated.
- Case math spot-checked: a `retailer_other` case with ₱7.80M declared against ₱15.15M implied
  shows a ₱121,373.81 gap.
- `/portal`, `/dashboard`, `/cases/1` return 200 for the BPLO account and show the ordinance
  labels.
- geo: 21 pytest passed, ruff, format, and mypy clean. web: 21 vitest passed, `tsc`,
  eslint, and `next build` clean. CI run `47596425289` green.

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
| Certified barangay boundaries and zoning from CPDCO | Current polygons are a synthetic grid. Any real assessment is invalid on this geography. |
| Tax-bearing registry export (TIN, declared gross, capital, floor area, employees) | The public masterlist has none of it, so most rows cannot be assessed. |
| Section 52 Presumptive Income Level schedule | The legal basis for estimating turnover instead of the median-sales-per-sqm heuristic. |
| Section 54 newly started business rules | New businesses are taxed differently; the engine ignores this. |
| Incentive rules from Ordinance 2017-033 | The incentive calculator currently uses invented rates. |
| Imagery decision (Mapbox token, Google key, or links only) | No embedded satellite or Street View. |
| Deployment target and real accounts | No server, domain, TLS, or named city users. |

### Not built

- Geocoding of registry rows. They carry an address but no coordinates, so they are invisible
  on the map and never participate in cross-matching (see §3).
- Batch or offline geocoding; the only geocoder is a live, per-point Nominatim call.
- Import of the full 11,302-row masterlist (400 rows are seeded).
- Login throttling, lockout, and password policy.
- Backup/restore rehearsal.
- Pagination or server-side filtering for the case list and map payload at real-data scale.
- Branch protection on `main` and the deployment secrets.

---

## 3. What is failed or broken

Ranked by how much it would mislead someone using the prototype today.

1. **Registry-only rows can never match a detection.** `find_candidates` requires
   `b.geom IS NOT NULL`, and the masterlist rows have no coordinates. 400 of 500 businesses
   are therefore absent from the map and from the nearest-permit logic. This is a functional
   gap, not a crash, but it means the "real registry" only improves names and barangays right
   now. Worse: if those rows are ever geocoded *without* turnover, they will sit in the
   cross-match radius declaring ₱0 and produce enormous false gaps. Any geocoding work must
   exclude or flag `registry_only` rows from matching.

2. **The staging dependabot PR cannot pass CI.** `dependabot/npm_and_yarn/...-8f887c5078`
   bumps eslint to 10 and TypeScript to 7; `eslint-config-next` then throws
   "typescript-eslint does not support TS 7.0" and the web job exits 2. Do not merge it;
   close it or pin the majors.

3. **The geography is a grid.** Barangay polygons are squares placed on a synthetic layout,
   not the city. Every distance, barangay label, and map position on real coordinates would be
   wrong. The interface says so, but it is the single largest blocker to anything real.

4. **The zoning overlay is decorative.** Zones are drawn on the map but no rule, tax, or case
   logic reads them. Either wire zoning into the assessment or remove it from the UI claim.

5. **Incentive calculator rates are invented.** 5% green building, 2% per ten hires, 15% cap.
   The UI calls them provisional; they are not in Ordinance 2017-033 as implemented here.

6. **No login throttling.** Credentials can be tried at will against `/api/auth/callback`.

7. **Turnover estimates are heuristic.** Median gross per square metre across businesses with
   data, times measured area. With only 100 synthetic records that median is a demo artefact.
   Section 52 would replace it; it has not been obtained.

8. **Stale on-screen copy** (fixed in the commit that added this file): the dashboard banner said
   the tax rates were not official, the map legend said rates were synthetic, and the analytics
   note said "provisional schedule". All three were wrong after `f2586a4`.

9. **Minor:** CI warns that `actions/checkout@v4`, `setup-node@v4`, `setup-python@v5` run on a
   deprecated Node 20 runtime. Harmless today. On this host `pnpm` is not on `PATH`; the
   documented `corepack pnpm …` commands work but bare `pnpm` does not.

Not broken, but often reported as such: `/analytics` redirects a BPLO user to `/dashboard` by
design (`requireRole(["auditor", "exec"])`).

---

## 4. What needs fixing

Ordered by cost-to-value. Items 1–3 are prerequisites for showing this to the city.

1. **Load the certified boundary file.** Replace the grid polygons in the seed with the HDX
   COD-AB or Georisk geometry for `0305416`, keep the official 35 names, and re-run barangay
   assignment. Add a check that each barangay polygon is within the city extent.
2. **Get turnover into the registry.** Either the tax-bearing export from BLPD/CTO or a
   Section 52 PIL lookup. Until then, state plainly on every case that the estimate is
   heuristic.
3. **Decide what registry-only rows are for.** Recommended: keep them for name/address
   resolution and barangay coverage, exclude them from `find_candidates`, and geocode them
   later only after turnover exists. Right now the exclusion is implicit (null geometry) and
   fragile.
4. **Fix the dependabot PR** (close and pin eslint/TypeScript, or upgrade
   `eslint-config-next` together with them).
5. **Wire zoning into the assessment** or drop the overlay from the UI. A displayed layer that
   affects nothing is a credibility risk with reviewers.
6. **Add login throttling** (per-IP and per-email counters) before any non-local deployment.
7. **Batch geocoding** for registry addresses with a local cache and rate limiting, so the
   map can show real businesses.
8. **Scale the read paths**: pagination on `/cases`, bbox or clustering for map business
   payloads, and an index review once real geometry is loaded.
9. **Rehearse backup and restore**, then record the timing in `README`.
10. **Enable branch protection** on `main` requiring `web-checks`, `geo-checks`,
    `docker-build`.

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
| Sign in as BPLO, open `/portal` | Ordinance 2017-033 heading, ten category groups, bracket counts (146 total), masterlist checkbox on the upload form |
| Expand "Retailers, other" | Three brackets: ≤₱50,000 at ₱0 (barangay), ₱50,000.01–₱400,000 at ₱1,650 + 3.30%, above ₱400,000 at ₱13,200 + 1.65% |
| Upload `apps/web/scripts/fixtures/csfp-business-masterlist-sample.csv` with the masterlist box ticked | 400 accepted, 0 rejected, message names the registry-only mode |
| Upload the same file without the box | Upload fails with "Missing required columns", proving strict mode still guards assessable imports |
| Open `/map` | 100 green businesses + 12 red cases on the synthetic grid; legend says boundaries are synthetic and rates follow the ordinance |
| Open any case | Declared vs measured area, candidate list, gap, ordinance category label, imagery links, transition buttons valid for its status |
| Try an invalid transition (e.g. forwarded → new) | Rejected server-side, not just hidden in the UI |
| Open `/analytics` as auditor/exec | Totals, barangay hotspots, CSV export downloads |
| Open `/analytics` as BPLO | Redirect to `/dashboard` (by design) |
| `docker exec taxtrace-db-1 psql -U taxtrace -d taxtrace -c "SELECT status,count(*) FROM cases GROUP BY 1"` | 8 new, 1 under review, 1 verified, 1 forwarded, 1 dismissed |

### Automated checks

```bash
# web
cd apps/web
./node_modules/.bin/vitest.cmd run      # 21 passed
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

---

## 6. What is to continue

In order. Step 2 unblocks everything else.

1. **Close the dependabot PR** and pin the majors (eslint 10 / TypeScript 7 cannot work with
   `eslint-config-next` at its current version).
2. **Replace the synthetic geography** with HDX/Georisk geometry for `0305416`, keeping the
   official 35 barangay names and aliases. Re-run the seed and re-check barangay assignment.
3. **Request the tax-bearing registry export and the Section 52 PIL schedule** from BLPD/CTO,
   using `docs/data-sourcing.md` as the request text. Import a real sample when it arrives.
4. **Model Section 52 and Section 54** in the tax engine once the schedules are in hand, and
   replace `median_gross_per_sqm` with the PIL lookup.
5. **Confine registry-only rows** out of cross-matching explicitly, then add batch geocoding
   if the city wants those businesses on the map.
6. **Get the incentive rules** for Ordinance 2017-033 or remove the calculator from the pilot
   demo.
7. **Harden for sharing**: login throttling, branch protection, a reviewed backup/restore, and
   a named account list instead of the shared demo password.
8. **Run the pilot**: 20–40 real detections reviewed by an actual auditor, then compare the
   estimated gaps with the Treasurer's own numbers. That comparison, not more features, is
   what decides whether Phase 1 worked.
9. Only after that: Phase 2 (automatic detection, crowdsourcing, mobile capture) as a separate
   decision record.

### Definition of done for Phase 1 acceptance

- Certified boundaries loaded and the map positions are real.
- Every case states its tax category, its bracket, and its assumption.
- An auditor can take a detection from pin to forwarded decision without leaving the app and
  without any number changing silently.
- The gap figures differ from the Treasurer's own computations only where the assumption
  differs, and that difference is explainable in one sentence.
