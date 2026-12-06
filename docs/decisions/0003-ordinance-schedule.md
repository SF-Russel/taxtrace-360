# ADR 0003: Ordinance 2017-033 tax schedule and registry-only imports

- Status: accepted
- Date: 2026-12-06
- Supersedes the provisional rate table described in ADR 0002

## Context

Phase 1 shipped with a continuous placeholder schedule (0.5%–0.75% of gross sales).
The real Section 51 of City Ordinance No. 2017-033 is now available as a public PDF, and
its structure is different in kind:

- ten business categories, each with its own table;
- most categories use stepped fixed amounts per bracket, not a percentage;
- retailers use 3.30% (or 1.65% for essential commodities) on the first ₱400,000, then a
  lower rate on the excess;
- banks pay a flat 0.825% of receipts.

The city also publishes a monthly business masterlist as a PDF. It carries business name,
phone, address, barangay, and business line, but no permit number, floor area, or turnover.

## Decision

1. Store one bracket table per Section 51 category. `tax_brackets` gains a `category`
   column, and the unique key becomes `(schedule_id, category, sort)`.
2. Keep the existing `base + marginal_rate × excess` model. It expresses every ordinance
   table: stepped brackets use rate 0, and the retailer tiers use a base equal to the tax
   at the lower bound.
3. Add `tax_category` to `businesses` and `cases`. The pipeline selects the table from the
   business's category, falling back to `services` when unknown.
4. Ship the schedule as data in `config/tax-schedule-2017-033.json`, loaded by the seed.
5. Accept the public masterlist as a second import mode. In registry-only mode a permit
   number is derived from the business identity, floor area and turnover default to zero,
   and rows are flagged `registry_only`.

## Consequences

- Assessments change materially. A retailer at ₱1M turnover owes ₱23,100, not ~₱7,600.
- Case totals now depend on the business category, so the category must be correct. The
  masterlist's trailing " E" (essential commodities) is mapped explicitly.
- Registry-only rows cannot be assessed: they have no turnover. They improve name and
  barangay coverage, and they make the importer's aliases exercise real strings.
- Boundary polygons remain synthetic. The tax schedule may be cited as Ordinance 2017-033;
  the geography may not.
- Section 52 (Presumptive Income Level) and Section 54 (newly started business) are still
  not modelled. Both need data or inputs the pilot does not yet have.
