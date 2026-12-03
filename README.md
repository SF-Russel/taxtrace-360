# TaxTrace-360

Geospatial business permit and revenue intelligence for Philippine local government units.

Phase 1 prototype. The system compares permit records with what imagery shows, estimates the local
business tax gap, and routes every mismatch to a human reviewer. It recommends. People decide.

Pilot site: City of San Fernando, Pampanga.

---

## Status: Phase 0

| Phase 0 item | State |
|---|---|
| Monorepo and workspace | Done |
| Docker Compose with PostgreSQL + PostGIS | Done |
| Next.js shell with login and role guards | Done |
| FastAPI shell with `/health` | Done |
| First migration and seed | Done |
| GitHub Actions CI | Done |
| Product features | Not started, Phase 1 |

What is deliberately absent: registry import, map, detections, case workflow, analytics, and
imagery. Phase 0 is a running foundation, not a mock interface.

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

The seed creates three accounts, all with the password from `SEED_PASSWORD` in `.env`
(`TaxTraceDev!2026` by default):

| Email | Role |
|---|---|
| bplo@csfp.gov.ph | BPLO staff |
| auditor@csfp.gov.ph | Treasurer's auditor |
| exec@csfp.gov.ph | Executive, read-only |

Change the password before any shared demo. The accounts are local fixtures, not real city users.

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
| `corepack pnpm db:seed` | Upsert the three demo accounts |
| `docker compose up --build` | Full local stack |
| `docker compose down -v` | Stop and delete the local database |

Migrations live in `db/migrations`, are plain SQL, and are applied once each through the
`_migrations` table. Review them like code. Never edit an applied migration; add another one.

---

## Repository layout

```
apps/web/                 Next.js UI, API routes, auth, Drizzle schema
services/geo/             FastAPI service for the spatial and tax pipeline
db/migrations/            ordered SQL migrations
docker/                   Dockerfiles and Caddyfile
config/                   LGU configuration, added in Phase 1
docs/                     architecture decisions and run notes
compose.yaml              local stack
compose.prod.yaml         production stack with Caddy
```

---

## GitHub setup

The repository is ready for GitHub, but the remote is not created here because that needs your
account. Do this once:

1. Create a private repository named `taxtrace-360` under the team account.
2. From this directory:
   ```bash
   git init
   git add .
   git commit -m "chore: phase 0 foundation"
   git branch -M main
   git remote add origin git@github.com:<org>/taxtrace-360.git
   git push -u origin main
   ```
3. In repository settings, protect `main`: require a pull request, require the three CI checks
   (`web-checks`, `geo-checks`, `docker-build`), and block force pushes.
4. Create environments `staging` and `production`. Add required reviewers to `production`.
5. Add repository secrets when deployment starts: `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`,
   `GHCR_PAT`. Do not add them before the server exists.

CI runs on every pull request and on pushes to `main`. It does not deploy anything yet. Release
and deploy workflows belong to the pilot hardening phase, after there is something worth
deploying.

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
docker compose exec db pg_dump -U taxtrace -Fc taxtrace > backup.dump
```

An untested backup is not a backup. Restore one before the pilot demo.

---

## Next: Phase 1

1. Finalize the schema from the database diagram.
2. Build the registry importer with a row-level error report.
3. Load the 35 barangay polygons, zoning, and the Ordinance 2017-033 schedule.
4. Seed around 100 realistic records and a few known mismatches.
5. Prove `ST_DWithin` and point-in-polygon against that data.

The full plan is in `../TaxTrace-360_Tech_Stack_and_Development_Plan.md`.
