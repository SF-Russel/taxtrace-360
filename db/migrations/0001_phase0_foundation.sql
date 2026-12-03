-- Phase 0 foundation: spatial extension and the account table.
-- TaxTrace-360 is LGU-agnostic. Nothing here references San Fernando.

CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE IF NOT EXISTS users (
  id            serial PRIMARY KEY,
  name          text NOT NULL,
  email         text NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT users_role_check CHECK (role IN ('bplo_staff', 'auditor', 'exec'))
);

CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users (email);
