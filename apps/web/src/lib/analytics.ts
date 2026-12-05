import { sql } from "@/lib/db";
import type { CaseStatus } from "@/lib/cases";

export type StatusAggregate = { status: CaseStatus; count: number; gap: string };
export type BarangayAggregate = { name: string; count: number; gap: string };

export type Analytics = {
  totalCases: number;
  openCases: number;
  verifiedCases: number;
  forwardedCases: number;
  dismissedCases: number;
  estimatedGap: string;
  verifiedGap: string;
  forwardedGap: string;
  byStatus: StatusAggregate[];
  byBarangay: BarangayAggregate[];
};

export async function getAnalytics(): Promise<Analytics> {
  const totalsRows = await sql<
    {
      total_cases: number;
      open_cases: number;
      verified_cases: number;
      forwarded_cases: number;
      dismissed_cases: number;
      estimated_gap: string;
      verified_gap: string;
      forwarded_gap: string;
    }[]
  >`
    SELECT
      count(*)::int AS total_cases,
      count(*) FILTER (WHERE status IN ('new', 'under_review'))::int AS open_cases,
      count(*) FILTER (WHERE status = 'verified')::int AS verified_cases,
      count(*) FILTER (WHERE status = 'forwarded')::int AS forwarded_cases,
      count(*) FILTER (WHERE status = 'dismissed')::int AS dismissed_cases,
      COALESCE(sum(estimated_gap), 0)::numeric(14,2) AS estimated_gap,
      COALESCE(sum(estimated_gap) FILTER (WHERE status = 'verified'), 0)::numeric(14,2) AS verified_gap,
      COALESCE(sum(estimated_gap) FILTER (WHERE status = 'forwarded'), 0)::numeric(14,2) AS forwarded_gap
    FROM cases
  `;

  const totals = totalsRows[0] ?? {
    total_cases: 0,
    open_cases: 0,
    verified_cases: 0,
    forwarded_cases: 0,
    dismissed_cases: 0,
    estimated_gap: "0",
    verified_gap: "0",
    forwarded_gap: "0",
  };

  const byStatus = await sql<StatusAggregate[]>`
    SELECT status, count(*)::int AS count, COALESCE(sum(estimated_gap), 0)::numeric(14,2) AS gap
    FROM cases
    GROUP BY status
    ORDER BY sum(estimated_gap) DESC
  `;

  const byBarangay = await sql<BarangayAggregate[]>`
    SELECT COALESCE(br.name, 'Unassigned') AS name,
           count(*)::int AS count,
           COALESCE(sum(c.estimated_gap), 0)::numeric(14,2) AS gap
    FROM cases c
    JOIN detections d ON d.id = c.detection_id
    LEFT JOIN barangays br ON br.id = d.barangay_id
    GROUP BY br.name
    ORDER BY sum(c.estimated_gap) DESC
    LIMIT 10
  `;

  return {
    totalCases: totals.total_cases,
    openCases: totals.open_cases,
    verifiedCases: totals.verified_cases,
    forwardedCases: totals.forwarded_cases,
    dismissedCases: totals.dismissed_cases,
    estimatedGap: totals.estimated_gap,
    verifiedGap: totals.verified_gap,
    forwardedGap: totals.forwarded_gap,
    byStatus,
    byBarangay,
  };
}
