import { describe, expect, it } from "vitest";
import { computeIncentives, INCENTIVE_RULES, incentiveRulesAvailable } from "./incentives";

describe("computeIncentives", () => {
  it("is disabled until the city supplies ordinance-backed rules", () => {
    expect(INCENTIVE_RULES).toHaveLength(0);
    expect(incentiveRulesAvailable).toBe(false);
  });

  it("returns no credit rather than an invented rate", () => {
    const result = computeIncentives({
      declaredTax: 10000,
      greenBuilding: true,
      localHires: 30,
    });
    expect(result.greenCredit).toBe(0);
    expect(result.hiringCredit).toBe(0);
    expect(result.totalCredit).toBe(0);
    expect(result.netTax).toBe(10000);
    expect(result.rules.join(" ")).toMatch(/not loaded|not supplied/i);
  });

  it("treats negative declared tax as zero", () => {
    const result = computeIncentives({ declaredTax: -500, greenBuilding: true, localHires: -20 });
    expect(result.declaredTax).toBe(0);
    expect(result.totalCredit).toBe(0);
  });
});
