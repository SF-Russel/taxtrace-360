/**
 * Ordinance 2017-033 incentive rules have not been supplied by the city.
 *
 * The earlier prototype used invented rates (5% green building, 2% per ten
 * hires, 15% cap). Those were removed because a calculator that looks official
 * but has no ordinance behind it is a credibility risk with reviewers. This
 * module stays as the seam: add the verified rules here, set a source, and the
 * UI turns back on.
 */
export type IncentiveRule = {
  kind: "green_building" | "local_hiring";
  rate: number;
  cap: number;
  label: string;
};

export const INCENTIVE_RULES: readonly IncentiveRule[] = [];
export const INCENTIVE_SOURCE = "Ordinance 2017-033 incentive schedule (not supplied)";
export const incentiveRulesAvailable = INCENTIVE_RULES.length > 0;

export type IncentiveInput = {
  declaredTax: number;
  greenBuilding: boolean;
  localHires: number;
};

export type IncentiveResult = {
  declaredTax: number;
  greenCredit: number;
  hiringCredit: number;
  totalCredit: number;
  netTax: number;
  rules: string[];
};

export function computeIncentives(input: IncentiveInput): IncentiveResult {
  const declaredTax = Math.max(0, input.declaredTax);
  return {
    declaredTax,
    greenCredit: 0,
    hiringCredit: 0,
    totalCredit: 0,
    netTax: declaredTax,
    rules: [
      "No ordinance-backed incentive rules are loaded, so no credit is computed.",
      `Source pending: ${INCENTIVE_SOURCE}.`,
    ],
  };
}
