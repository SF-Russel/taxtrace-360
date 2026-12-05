import { describe, expect, it } from "vitest";
import { computeIncentives } from "./incentives";

describe("computeIncentives", () => {
  it("returns no credit when nothing qualifies", () => {
    const result = computeIncentives({ declaredTax: 10000, greenBuilding: false, localHires: 0 });
    expect(result.totalCredit).toBe(0);
    expect(result.netTax).toBe(10000);
  });

  it("applies a five percent green building credit", () => {
    const result = computeIncentives({ declaredTax: 10000, greenBuilding: true, localHires: 0 });
    expect(result.greenCredit).toBe(500);
    expect(result.netTax).toBe(9500);
  });

  it("applies two percent per ten local hires", () => {
    const result = computeIncentives({ declaredTax: 10000, greenBuilding: false, localHires: 30 });
    expect(result.hiringCredit).toBe(600);
  });

  it("caps the hiring credit at ten percent", () => {
    const result = computeIncentives({ declaredTax: 10000, greenBuilding: false, localHires: 1000 });
    expect(result.hiringCredit).toBe(1000);
  });

  it("caps the combined credit at fifteen percent", () => {
    const result = computeIncentives({ declaredTax: 10000, greenBuilding: true, localHires: 1000 });
    expect(result.totalCredit).toBe(1500);
    expect(result.netTax).toBe(8500);
  });

  it("treats negative inputs as zero", () => {
    const result = computeIncentives({ declaredTax: -500, greenBuilding: true, localHires: -20 });
    expect(result.declaredTax).toBe(0);
    expect(result.totalCredit).toBe(0);
  });
});
