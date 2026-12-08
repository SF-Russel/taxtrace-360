-- Read-path indexes and an explicit registry-only guard.
--
-- find_candidates now requires registry_only = false and gross_sales > 0, so
-- the cross-match index only needs the rows that can match. The case queue
-- pages by (status, gap, id); give it a matching composite index.

CREATE INDEX IF NOT EXISTS businesses_matchable_geom_idx
  ON businesses USING GIST (geom)
  WHERE registry_only = false AND status = 'active';

CREATE INDEX IF NOT EXISTS cases_status_gap_id_idx
  ON cases (status, estimated_gap DESC, id DESC);
