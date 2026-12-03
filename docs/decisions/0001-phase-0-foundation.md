# ADR 0001: Phase 0 foundation

Date: 2026-12-03
Status: Accepted

## Context

Phase 0 has to produce a running foundation for TaxTrace-360 before any product
feature is built: one repository, one local stack, one deploy path, and an
account model with the three roles from the system guide.

## Decisions

### Monorepo with pnpm workspaces

`apps/web` (Next.js) and `services/geo` (FastAPI) share one repository, one lock
file, and one CI pipeline. The split is by runtime, not by team, and keeps the
spatial pipeline in Python where the GIS libraries live.

### PostgreSQL 16 + PostGIS from the first migration

Barangay boundaries, zoning, and point-in-polygon checks are Phase 1 features.
Enabling PostGIS in `0001` avoids a migration that rewrites the database after
real registry data arrives.

### Auth.js with a credentials provider and JWT sessions

The pilot has city-issued accounts, no self-registration, and no external
identity provider. Credentials plus a JWT session keeps the login flow inside
the Next.js process and avoids a session table that nothing else needs.
Passwords are bcrypt hashes; the seed is a local fixture and is not used in
production.

Role checks run on the server in layouts and pages (`requireRole`), not only in
the navigation. Hiding a link is not access control.

### Docker Compose on one VPS instead of a PaaS

The guide names Render and Railway. Both work, but the pilot already needs a
stateful PostGIS database, a Python service, and a reverse proxy with a real
domain. Compose on one VPS keeps the cost flat and the network private, with
Caddy handling TLS. Render/Railway remain a fallback if the server becomes an
operational burden.

### Local builds skip the standalone output

Next.js standalone output is required for the web image. Windows without
symlink privileges cannot produce it, so `NEXT_OUTPUT=standalone` enables it
and Docker sets that variable. Local `next start` uses the regular build.

## Consequences

- `AUTH_URL` must match the public origin. Without it Auth.js builds redirects
  from the container hostname.
- Migrations are plain SQL, applied by a small runner and recorded in
  `_migrations`. They are reviewed like code.
- CI checks lint, types, tests, builds, Python checks, both images, and the
  production compose file. It does not deploy.
