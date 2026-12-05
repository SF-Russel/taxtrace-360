import { describe, expect, it } from "vitest";
import { canTransition, caseStatusLabels, isCaseStatus, nextStatuses } from "./cases";

describe("case lifecycle", () => {
  it("follows the documented forward path", () => {
    expect(canTransition("new", "under_review")).toBe(true);
    expect(canTransition("under_review", "verified")).toBe(true);
    expect(canTransition("verified", "forwarded")).toBe(true);
  });

  it("allows a dismissal from the three active states", () => {
    expect(canTransition("new", "dismissed")).toBe(true);
    expect(canTransition("under_review", "dismissed")).toBe(true);
    expect(canTransition("verified", "dismissed")).toBe(true);
  });

  it("blocks skipping review or leaving a final state", () => {
    expect(canTransition("new", "verified")).toBe(false);
    expect(canTransition("new", "forwarded")).toBe(false);
    expect(canTransition("forwarded", "verified")).toBe(false);
    expect(canTransition("dismissed", "new")).toBe(false);
    expect(nextStatuses("forwarded")).toHaveLength(0);
  });

  it("validates statuses and labels every one", () => {
    expect(isCaseStatus("under_review")).toBe(true);
    expect(isCaseStatus("approved")).toBe(false);
    expect(caseStatusLabels.forwarded).toBe("For collection");
  });
});
