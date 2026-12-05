-- Phase 1 domain: registry, geography, detections, cases, schedule, configuration.
-- Rates and boundaries seeded here are provisional pilot fixtures, not the
-- official Ordinance 2017-033 or the city's authoritative boundary file.

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS barangays (
  id         serial PRIMARY KEY,
  code       text NOT NULL,
  name       text NOT NULL,
  geom       geometry(MultiPolygon, 4326) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT barangays_code_key UNIQUE (code)
);

CREATE INDEX IF NOT EXISTS barangays_geom_idx ON barangays USING GIST (geom);

CREATE TABLE IF NOT EXISTS zones (
  id         serial PRIMARY KEY,
  name       text NOT NULL,
  kind       text NOT NULL,
  geom       geometry(MultiPolygon, 4326) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT zones_kind_check CHECK (kind IN ('commercial', 'business', 'residential', 'industrial', 'mixed', 'other'))
);

CREATE INDEX IF NOT EXISTS zones_geom_idx ON zones USING GIST (geom);

CREATE TABLE IF NOT EXISTS tax_schedules (
  id             serial PRIMARY KEY,
  name           text NOT NULL,
  ordinance      text NOT NULL,
  effective_year integer NOT NULL,
  is_active      boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tax_brackets (
  id             serial PRIMARY KEY,
  schedule_id    integer NOT NULL REFERENCES tax_schedules (id) ON DELETE CASCADE,
  sort           integer NOT NULL,
  min_gross      numeric(14, 2) NOT NULL,
  max_gross      numeric(14, 2),
  base_tax       numeric(14, 2) NOT NULL,
  marginal_rate  numeric(7, 6) NOT NULL,
  label          text NOT NULL,
  CONSTRAINT tax_brackets_sort_key UNIQUE (schedule_id, sort),
  CONSTRAINT tax_brackets_range_check CHECK (max_gross IS NULL OR max_gross > min_gross)
);

CREATE TABLE IF NOT EXISTS businesses (
  id                  serial PRIMARY KEY,
  permit_no           text NOT NULL,
  name                text NOT NULL,
  owner_name          text,
  address             text,
  barangay_id         integer REFERENCES barangays (id),
  category            text NOT NULL,
  declared_floor_area numeric(12, 2) NOT NULL DEFAULT 0,
  gross_sales         numeric(14, 2) NOT NULL DEFAULT 0,
  employees           integer,
  lat                 double precision,
  lng                 double precision,
  geom                geometry(Point, 4326),
  status              text NOT NULL DEFAULT 'active',
  import_id           integer,
  created_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT businesses_permit_no_key UNIQUE (permit_no),
  CONSTRAINT businesses_status_check CHECK (status IN ('active', 'closed', 'suspended')),
  CONSTRAINT businesses_area_check CHECK (declared_floor_area >= 0),
  CONSTRAINT businesses_sales_check CHECK (gross_sales >= 0)
);

CREATE INDEX IF NOT EXISTS businesses_geom_idx ON businesses USING GIST (geom);
CREATE INDEX IF NOT EXISTS businesses_barangay_idx ON businesses (barangay_id);
CREATE INDEX IF NOT EXISTS businesses_name_trgm_idx ON businesses USING GIN (name gin_trgm_ops);

CREATE TABLE IF NOT EXISTS settings (
  key        text PRIMARY KEY,
  value      jsonb NOT NULL,
  updated_by integer REFERENCES users (id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS imports (
  id            serial PRIMARY KEY,
  filename      text NOT NULL,
  uploaded_by   integer REFERENCES users (id),
  status        text NOT NULL,
  total_rows    integer NOT NULL DEFAULT 0,
  accepted_rows integer NOT NULL DEFAULT 0,
  rejected_rows integer NOT NULL DEFAULT 0,
  report        jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT imports_status_check CHECK (status IN ('completed', 'failed'))
);

CREATE TABLE IF NOT EXISTS detections (
  id             serial PRIMARY KEY,
  geom           geometry(Point, 4326) NOT NULL,
  footprint_geom geometry(Polygon, 4326),
  footprint_sqm  numeric(12, 2),
  address        text,
  barangay_id    integer REFERENCES barangays (id),
  business_id    integer REFERENCES businesses (id),
  source         text NOT NULL DEFAULT 'manual',
  created_by     integer REFERENCES users (id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  evaluated_at   timestamptz,
  CONSTRAINT detections_source_check CHECK (source IN ('manual', 'import'))
);

CREATE INDEX IF NOT EXISTS detections_geom_idx ON detections USING GIST (geom);

CREATE TABLE IF NOT EXISTS cases (
  id                  serial PRIMARY KEY,
  detection_id        integer NOT NULL REFERENCES detections (id) ON DELETE CASCADE,
  business_id         integer REFERENCES businesses (id),
  status              text NOT NULL DEFAULT 'new',
  declared_floor_area numeric(12, 2) NOT NULL DEFAULT 0,
  measured_floor_area numeric(12, 2) NOT NULL DEFAULT 0,
  footprint_ratio     numeric(8, 4) NOT NULL DEFAULT 0,
  declared_gross_sales numeric(14, 2) NOT NULL DEFAULT 0,
  implied_gross_sales numeric(14, 2) NOT NULL DEFAULT 0,
  declared_tax        numeric(14, 2) NOT NULL DEFAULT 0,
  assessed_tax        numeric(14, 2) NOT NULL DEFAULT 0,
  estimated_gap       numeric(14, 2) NOT NULL DEFAULT 0,
  size_class          text NOT NULL,
  rationale           jsonb NOT NULL DEFAULT '{}'::jsonb,
  assigned_to         integer REFERENCES users (id),
  decision_note       text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT cases_detection_key UNIQUE (detection_id),
  CONSTRAINT cases_status_check CHECK (status IN ('new', 'under_review', 'verified', 'forwarded', 'dismissed'))
);

CREATE INDEX IF NOT EXISTS cases_status_idx ON cases (status);
CREATE INDEX IF NOT EXISTS cases_gap_idx ON cases (estimated_gap DESC);

CREATE TABLE IF NOT EXISTS case_events (
  id          serial PRIMARY KEY,
  case_id     integer NOT NULL REFERENCES cases (id) ON DELETE CASCADE,
  actor_id    integer REFERENCES users (id),
  from_status text,
  to_status   text NOT NULL,
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS case_events_case_idx ON case_events (case_id, created_at);

CREATE TABLE IF NOT EXISTS geocode_cache (
  key         text PRIMARY KEY,
  address     text,
  payload     jsonb,
  fetched_at  timestamptz NOT NULL DEFAULT now()
);

INSERT INTO settings (key, value)
VALUES
  ('cross_match_radius_m', '15'::jsonb),
  ('under_declaration_ratio', '1.5'::jsonb),
  ('demo_mode', 'true'::jsonb)
ON CONFLICT (key) DO NOTHING;
