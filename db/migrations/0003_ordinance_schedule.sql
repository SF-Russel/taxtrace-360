-- Ordinance 2017-033 schedule support.
-- Brackets are now grouped by the Section 51 business category, and registry
-- rows carry the category that selects their schedule.

ALTER TABLE tax_brackets ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'services';

ALTER TABLE tax_brackets DROP CONSTRAINT IF EXISTS tax_brackets_sort_key;
ALTER TABLE tax_brackets
  ADD CONSTRAINT tax_brackets_category_sort_key UNIQUE (schedule_id, category, sort);

CREATE INDEX IF NOT EXISTS tax_brackets_category_idx ON tax_brackets (schedule_id, category, sort);

ALTER TABLE businesses ADD COLUMN IF NOT EXISTS tax_category text;
-- A registry-only row comes from the public masterlist: it has no turnover or
-- floor area, so it cannot produce an assessment on its own.
ALTER TABLE businesses ADD COLUMN IF NOT EXISTS registry_only boolean NOT NULL DEFAULT false;

ALTER TABLE cases ADD COLUMN IF NOT EXISTS tax_category text;

CREATE INDEX IF NOT EXISTS businesses_tax_category_idx ON businesses (tax_category);
