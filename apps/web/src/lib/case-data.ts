import { sql } from "@/lib/db";
import type { CaseStatus } from "@/lib/cases";

export type CaseListItem = {
  id: number;
  status: CaseStatus;
  business_name: string | null;
  category: string | null;
  barangay: string | null;
  estimated_gap: string;
  measured_area: string;
  declared_area: string;
  created_at: Date;
};

export type CaseCandidate = {
  id: number;
  name: string;
  permit_no: string;
  category: string;
  distance_m: number;
};

export type CaseRationale = {
  address?: string;
  barangay?: string;
  candidates?: CaseCandidate[];
  unregistered?: boolean;
  assumption?: string;
  bracket?: string;
  tax_category?: string;
  imagery?: { street_view?: string; map?: string };
  measured_area?: string;
  declared_area?: string;
};

export type CaseDetail = {
  id: number;
  status: CaseStatus;
  business_id: number | null;
  business_name: string | null;
  permit_no: string | null;
  business_address: string | null;
  category: string | null;
  tax_category: string | null;
  barangay: string | null;
  lat: number;
  lng: number;
  detection_address: string | null;
  footprint_sqm: string | null;
  declared_area: string;
  measured_area: string;
  footprint_ratio: string;
  declared_gross_sales: string;
  implied_gross_sales: string;
  declared_tax: string;
  assessed_tax: string;
  estimated_gap: string;
  size_class: string;
  rationale: CaseRationale;
  decision_note: string | null;
  reviewer: string | null;
  assigned_to: number | null;
  created_at: Date;
  updated_at: Date;
  detection_created_at: Date;
};

export type CaseEvent = {
  id: number;
  from_status: string | null;
  to_status: string;
  note: string | null;
  actor: string | null;
  created_at: Date;
};

export const DEFAULT_CASE_PAGE_SIZE = 25;

export type CasePage = {
  items: CaseListItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

export async function listCases(status?: string, limit?: number): Promise<CaseListItem[]> {
  return sql<CaseListItem[]>`
    SELECT c.id, c.status, c.estimated_gap,
           c.measured_floor_area AS measured_area,
           c.declared_floor_area AS declared_area,
           c.created_at, b.name AS business_name, b.category, br.name AS barangay
    FROM cases c
    JOIN detections d ON d.id = c.detection_id
    LEFT JOIN businesses b ON b.id = c.business_id
    LEFT JOIN barangays br ON br.id = d.barangay_id
    WHERE (${status ?? null}::text IS NULL OR c.status = ${status ?? null})
    ORDER BY c.estimated_gap DESC, c.id DESC
    ${limit === undefined ? sql`` : sql`LIMIT ${limit}`}
  `;
}

export async function getCasePage(
  status: string | undefined,
  requestedPage: number,
  pageSize = DEFAULT_CASE_PAGE_SIZE,
): Promise<CasePage> {
  const countRows = await sql<{ total: number }[]>`
    SELECT count(*)::int AS total
    FROM cases c
    WHERE (${status ?? null}::text IS NULL OR c.status = ${status ?? null})
  `;
  const total = countRows[0]?.total ?? 0;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage)), pageCount);
  const items = await sql<CaseListItem[]>`
    SELECT c.id, c.status, c.estimated_gap,
           c.measured_floor_area AS measured_area,
           c.declared_floor_area AS declared_area,
           c.created_at, b.name AS business_name, b.category, br.name AS barangay
    FROM cases c
    JOIN detections d ON d.id = c.detection_id
    LEFT JOIN businesses b ON b.id = c.business_id
    LEFT JOIN barangays br ON br.id = d.barangay_id
    WHERE (${status ?? null}::text IS NULL OR c.status = ${status ?? null})
    ORDER BY c.estimated_gap DESC, c.id DESC
    LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
  `;
  return { items, total, page, pageSize, pageCount };
}

export async function getCaseDetail(id: number): Promise<CaseDetail | null> {
  const rows = await sql<CaseDetail[]>`
    SELECT c.id, c.status, c.business_id, c.declared_floor_area AS declared_area,
           c.measured_floor_area AS measured_area, c.footprint_ratio,
           c.declared_gross_sales, c.implied_gross_sales, c.declared_tax,
           c.assessed_tax, c.estimated_gap, c.size_class, c.rationale,
           c.decision_note, c.assigned_to, c.created_at, c.updated_at,
           ST_Y(d.geom) AS lat, ST_X(d.geom) AS lng,
           d.address AS detection_address, d.footprint_sqm,
           d.created_at AS detection_created_at,
           b.name AS business_name, b.permit_no, b.address AS business_address,
           b.category, c.tax_category, br.name AS barangay, u.name AS reviewer
    FROM cases c
    JOIN detections d ON d.id = c.detection_id
    LEFT JOIN businesses b ON b.id = c.business_id
    LEFT JOIN barangays br ON br.id = d.barangay_id
    LEFT JOIN users u ON u.id = c.assigned_to
    WHERE c.id = ${id}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function getCaseEvents(caseId: number): Promise<CaseEvent[]> {
  return sql<CaseEvent[]>`
    SELECT e.id, e.from_status, e.to_status, e.note, e.created_at, u.name AS actor
    FROM case_events e
    LEFT JOIN users u ON u.id = e.actor_id
    WHERE e.case_id = ${caseId}
    ORDER BY e.created_at ASC, e.id ASC
  `;
}
