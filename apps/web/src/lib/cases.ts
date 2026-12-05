export const CASE_STATUSES = [
  "new",
  "under_review",
  "verified",
  "forwarded",
  "dismissed",
] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];

export const caseStatusLabels: Record<CaseStatus, string> = {
  new: "New",
  under_review: "Under review",
  verified: "Verified",
  forwarded: "For collection",
  dismissed: "Dismissed",
};

export const caseStatusDescriptions: Record<CaseStatus, string> = {
  new: "Created from a detection and waiting for an auditor.",
  under_review: "An auditor is checking imagery and the registry record.",
  verified: "The mismatch is confirmed and the gap is accepted.",
  forwarded: "Handed to the Treasurer's collection unit.",
  dismissed: "No violation, or a false positive.",
};

const TRANSITIONS: Record<CaseStatus, readonly CaseStatus[]> = {
  new: ["under_review", "dismissed"],
  under_review: ["verified", "dismissed"],
  verified: ["forwarded", "dismissed"],
  forwarded: [],
  dismissed: [],
};

export function nextStatuses(status: CaseStatus): readonly CaseStatus[] {
  return TRANSITIONS[status];
}

export function canTransition(from: CaseStatus, to: CaseStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

export function isCaseStatus(value: string): value is CaseStatus {
  return (CASE_STATUSES as readonly string[]).includes(value);
}

export const statusTone: Record<CaseStatus, string> = {
  new: "border-[#c9d8cc] bg-[#e8f0e9] text-[#1d5a3a]",
  under_review: "border-[#d9c9a8] bg-[#f6edd9] text-[#7a5312]",
  verified: "border-[#b9cfd8] bg-[#e4eef1] text-[#225263]",
  forwarded: "border-[#c4bdd6] bg-[#ece8f4] text-[#4b3b75]",
  dismissed: "border-[#d8d4c5] bg-[#efecdf] text-[#5b6a60]",
};
