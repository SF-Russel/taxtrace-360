export const ROLES = ["bplo_staff", "auditor", "exec"] as const;

export type Role = (typeof ROLES)[number];

export const roleLabels: Record<Role, string> = {
  bplo_staff: "BPLO staff",
  auditor: "Treasurer's auditor",
  exec: "Executive",
};

export const roleDescriptions: Record<Role, string> = {
  bplo_staff: "Registry, detections, and the staff portal",
  auditor: "Audit cases and evidence review",
  exec: "Read-only maps and reports",
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}
