# TaxTrace-360

Geospatial business permit and revenue intelligence for Philippine local government units.

Phase 1 prototype. The system compares permit records with what imagery shows, estimates the local
business tax gap, and routes every mismatch to a human reviewer. It recommends. People decide.

Pilot site: City of San Fernando, Pampanga.

---

## Status: Phase 1 prototype

| Phase 1 item | State |
|---|---|
| Domain schema: barangays, zones, businesses, detections, cases, audit trail | Done |
| Registry CSV importer with header aliases and a row-level report | Done |
| Leaflet city map on OpenStreetMap tiles, no API key | Done |
| Manual footprint pinning and polygon drawing | Done |
| Cross-match to the nearest permit with `ST_DWithin` | Done |
| Local business tax engine and estimated gap | Done |
| Case queue, case detail, allowed transitions, audit-only decisions | Done |
| Revenue dashboard, barangay hotspots, CSV export | Done |
| Input validation and policy settings in the staff portal | Done |
| 35 barangay polygons from PSA/NAMRIA; zoning, 100 permits, 12 cases | Done |
| Indicative geography swapped in for the synthetic grid | Done |
| Ordinance 2017-033 business tax schedule, all ten categories | Done |
| Published business masterlist imported as registry-only rows | Done |
| Certified boundaries, tax-bearing registry fields, PIL schedule | Waiting on the city |

Phase 2 additions such as automatic building detection, crowdsourcing, and mobile capture are
not started, by design.

---

## Requirements

- Node.js 22 or newer, with `corepack`
- Docker Desktop with Docker Compose
- Python 3.12 or newer for the geo service (only if you run it outside Docker)

---

## Quick start with Docker

```bash
cp .env.example .env
# edit AUTH_SECRET in .env, then:
docker compose up --build -d
docker compose exec web node apps/web/scripts/migrate.mjs
docker compose exec web node apps/web/scripts/seed.mjs
```

Open http://localhost:3000.

`AUTH_URL` in `.env` must match the origin you open in the browser. The default
is `http://localhost:3000`; change it if you use another port or a tunnel.

The seed replaces all demo domain data and keeps the three accounts. It needs the geo service
running, because every detection is evaluated through `POST /evaluate`. When you seed inside the
container the service address is already `http://geo:8000`; when you seed from the host, set
`GEO_SERVICE_URL=http://localhost:8000`.

The seed creates three accounts, all with the password from `SEED_PASSWORD` in `.env`
(`TaxTraceDev!2026` by default):

| Email | Role |
|---|---|
| bplo@csfp.gov.ph | BPLO staff |
| auditor@csfp.gov.ph | Treasurer's auditor |
| exec@csfp.gov.ph | Executive, read-only |

Change the password before any shared demo. The accounts are local fixtures, not real city users.

### What the seed loads

Everything below is synthetic except the tax schedule, the boundary polygons, and the
registry sample, which are labelled by source in the interface:

- 35 barangay polygons from PSA/NAMRIA (2023-11-06), clipped to PSGC `0305416`
- four illustrative zoning polygons, not read by any assessment
- the Ordinance 2017-033 Section 51 tax schedule, ten category tables
- 100 synthetic permit records with declared floor area and gross sales
- 400 real rows from the published business masterlist, as registry-only records
- 12 detections: 10 under-declaring structures and 2 unregistered structures
- 12 cases spread across the review lifecycle

The barangay polygons are indicative, not the certified CPDCO boundary file, so they are
suitable for a demo and not for a legal determination. Replace
`config/barangays-csfp-0305416.geojson` when the city supplies the certified file.

To rebuild that boundary file from the public source:

```bash
# 1. Download phl_admin4.geojson from the HDX COD-AB release (about 680 MB).
#    https://data.humdata.org/dataset/cod-ab-phl
python tools/extract_hdx_barangays.py phl_admin4.geojson config/barangays-csfp-0305416.geojson
```

The smaller barangay-boundaries release works too:
`node tools/extract_barangays.mjs barangays.geojson config/barangays-csfp-0305416.geojson`.

To convert a fresh masterlist PDF yourself:

```bash
python tools/pdf_masterlist_to_csv.py masterlist.pdf masterlist.csv --sample 400
```

Then upload the CSV in the staff portal with "public business masterlist" checked.

If the migrate or seed command runs before PostgreSQL is ready, wait for the health check and run
it again. `docker compose ps` shows the state.

---

## Local development without the web container

Run the database in Docker, and the two applications on the host:

```bash
cp .env.example .env
docker compose up -d db

corepack pnpm install
corepack pnpm --filter web db:migrate
corepack pnpm --filter web db:seed
corepack pnpm dev
```

The web app runs at http://localhost:3000.

For the geo service:

```bash
cd services/geo
python -m venv .venv
source .venv/Scripts/activate   # Windows Git Bash; use .venv\Scripts\activate in PowerShell
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```

Health checks:

- Web: http://localhost:3000/api/health
- Geo: http://localhost:8000/health

Both return 503 when the database is unreachable, not a false "ok".

---

## Commands

| Command | What it does |
|---|---|
| `corepack pnpm dev` | Next.js development server |
| `corepack pnpm build` | Production build |
| `corepack pnpm lint` | ESLint |
| `corepack pnpm typecheck` | TypeScript, no emit |
| `corepack pnpm test` | Vitest |
| `corepack pnpm db:migrate` | Apply SQL migrations in order |
| `corepack pnpm db:seed` | Reset demo domain data and rebuild the synthetic pilot |
| `docker compose up --build` | Full local stack |
| `docker compose down -v` | Stop and delete the local database |
| `pytest services/geo/tests` | Python tax and pipeline tests |

Migrations live in `db/migrations`, are plain SQL, and are applied once each through the
`_migrations` table. Review them like code. Never edit an applied migration; add another one.

---

## Repository and CI

The public repository is `https://github.com/SF-Russel/taxtrace-360`. `main` is the only long-lived
branch. CI runs the web checks, the Python checks, and both Docker builds on every push and pull
request.

Before inviting collaborators, enable branch protection on `main` and require `web-checks`,
`geo-checks`, and `docker-build`. Add deployment secrets (`VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`,
`GHCR_PAT`) only when the server exists.

---

## Repository layout

```
apps/web/                 Next.js UI, API routes, auth, Drizzle schema
services/geo/             FastAPI service for the spatial and tax pipeline
db/migrations/            ordered SQL migrations
docker/                   Dockerfiles and Caddyfile
config/                   LGU configuration and the barangay boundary file
docs/                     architecture decisions and run notes
tools/                    PDF conversion and boundary extraction scripts
compose.yaml              local stack
compose.prod.yaml         production stack with Caddy
```

---

## Map, imagery, and keys

The city map works with no API key:

- OpenStreetMap raster tiles for the basemap
- barangay and zoning overlays drawn from PostGIS
- click-to-pin and polygon drawing for BPLO staff
- Google Maps and Street View **links** built from coordinates

Two optional keys upgrade the experience, and the app degrades gracefully without them:

| Variable | What it enables | Without it |
|---|---|---|
| `MAPBOX_TOKEN` | Embedded static satellite images on case pages | Links to Google Maps instead |
| `GOOGLE_MAPS_KEY` | Embedded Street View | Street View opens in a new tab |

Nominatim is used for reverse geocoding, cached in PostGIS, with the barangay polygon as the
fallback. No key is required, and requests carry an identifying user agent.

---

## What the city still needs to provide

The prototype can be reviewed as-is. Where each input comes from, with verified links and office
contacts, is documented in [docs/data-sourcing.md](docs/data-sourcing.md).

Already public, no request needed:

- **BPLO registry**: the city publishes a business masterlist PDF at
  <https://cityofsanfernando.gov.ph/registered-businesses> (name, phone, address, barangay,
  business line).
- **Ordinance 2017-033**: the full revenue code, including the business tax schedule, is a public
  PDF on the city site.
- **Barangay boundaries**: indicative polygons from HDX COD-AB and the Georisk PSA service cover
  all 35 barangays.

Still needed from the city:

1. **Tax-bearing registry fields**: TIN, declared gross sales, capital, and the current
   Presumptive Income Level schedule, from BLPD or the City Treasurer's Office.
2. **Official boundaries and zoning**: certified barangay shapefile and the zoning overlay from
   CPDCO.
3. **A decision on imagery**: a Mapbox token for embedded satellite, a Google Maps key for embedded
   Street View, or neither if links are enough.
4. **Deployment target**: a domain and a VPS, or approval to use Render or Railway. Production
   needs `AUTH_SECRET`, `POSTGRES_PASSWORD`, and TLS.
5. **Accounts**: names and emails for the real BPLO staff, auditors, and executives, plus GitHub
   usernames for collaborators. Demo accounts are already seeded and enough for review.

Do not load real taxpayer data until the boundary file, the schedule, and the account list are
approved by the city.

---

## Production notes

`compose.prod.yaml` expects images in GitHub Container Registry and a `.env.production` on the
server:

```bash
cp .env.production.example .env.production
# set DOMAIN, GHCR_OWNER, POSTGRES_PASSWORD, AUTH_SECRET
chmod 600 .env.production
docker compose --env-file .env.production -f compose.prod.yaml pull
docker compose --env-file .env.production -f compose.prod.yaml up -d
```

Only Caddy publishes ports. The database and the Python service stay on the internal network.

Back up before the first real import:

```bash
docker compose exec -T db pg_dump -U taxtrace -Fc -f /tmp/taxtrace.dump taxtrace
docker compose cp db:/tmp/taxtrace.dump ./backup.dump
```

An untested backup is not a backup. The procedure below was rehearsed on 2026-12-06 against
the seeded database (500 businesses, 12 cases, 35 barangays, 146 brackets):

```bash
# 1. Dump inside the container (binary format, no shell redirection).
docker exec taxtrace-db-1 pg_dump -U taxtrace -Fc -f /tmp/taxtrace.dump taxtrace
docker cp taxtrace-db-1:/tmp/taxtrace.dump backup.dump          # 82 KB, 0.9 s

# 2. Restore into a scratch database on the same server.
docker exec taxtrace-db-1 dropdb -U taxtrace --if-exists taxtrace_restore
docker exec taxtrace-db-1 createdb -U taxtrace taxtrace_restore
docker exec taxtrace-db-1 pg_restore -U taxtrace -d taxtrace_restore --no-owner /tmp/taxtrace.dump
                                                                  # 1.8 s

# 3. Compare the counts, then drop the scratch database.
docker exec taxtrace-db-1 psql -U taxtrace -d taxtrace_restore -tAc \
  "SELECT (SELECT count(*) FROM businesses), (SELECT count(*) FROM cases)"
docker exec taxtrace-db-1 dropdb -U taxtrace taxtrace_restore
```

These timings are from a laptop with the seed data. Re-measure after the first real import,
and store the dump off the host, not beside the database.

---

## Next

The code path for Phase 1 is complete. The tax schedule is Ordinance 2017-033, the 35 barangays
are real PSA/NAMRIA polygons, and the published masterlist imports as registry-only rows. What
remains is city data, not code: the CPDCO certified boundary file, the tax-bearing registry
export, the Section 52 presumptive income schedule, and a reviewed pilot with real auditors.
Phase 2 proposals (automatic building detection, crowdsourced reports, mobile capture) stay out
of scope until the Phase 1 workflow is accepted.

The current state, gaps, and review checklist are in [docs/status.md](docs/status.md).

The full plan is in `../TaxTrace-360_Tech_Stack_and_Development_Plan.md`.
