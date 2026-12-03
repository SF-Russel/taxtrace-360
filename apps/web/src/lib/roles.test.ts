import { describe, expect, it } from "vitest";
import { isRole, roleLabels } from "./roles";

describe("roles", () => {
  it("accepts the three application roles", () => {
    expect(isRole("bplo_staff")).toBe(true);
    expect(isRole("auditor")).toBe(true);
    expect(isRole("exec")).toBe(true);
  });

  it("rejects anything else, including admin", () => {
    expect(isRole("admin")).toBe(false);
    expect(isRole(undefined)).toBe(false);
    expect(isRole("")).toBe(false);
  });

  it("has a human label for every role", () => {
    expect(roleLabels.bplo_staff).toBeTruthy();
    expect(roleLabels.auditor).toBeTruthy();
    expect(roleLabels.exec).toBeTruthy();
  });
});
