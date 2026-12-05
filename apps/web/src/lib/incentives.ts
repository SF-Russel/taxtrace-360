/**
 * Provisional incentive rules for the prototype. These are not Ordinance
 * 2017-033 rates. The calculator is isolated from case creation on purpose.
 */
const GREEN_BUILDING_RATE = 0.05;
const HIRING_RATE_PER_TEN = 0.02;
const HIRING_CAP = 0.1;
const TOTAL_CAP = 0.15;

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
  const greenCredit = input.greenBuilding ? declaredTax * GREEN_BUILDING_RATE : 0;

  const hires = Math.max(0, Math.floor(input.localHires));
  const hiringRate = Math.min(HIRING_CAP, Math.floor(hires / 10) * HIRING_RATE_PER_TEN);
  const hiringCredit = declaredTax * hiringRate;

  const rawCredit = greenCredit + hiringCredit;
  const totalCredit = Math.min(rawCredit, declaredTax * TOTAL_CAP);

  return {
    declaredTax,
    greenCredit,
    hiringCredit,
    totalCredit,
    netTax: declaredTax - totalCredit,
    rules: [
      `${GREEN_BUILDING_RATE * 100}% credit for a certified green building.`,
      `${HIRING_RATE_PER_TEN * 100}% credit per 10 local hires, capped at ${HIRING_CAP * 100}%.`,
      `Combined credit is capped at ${TOTAL_CAP * 100}% of the declared tax.`,
    ],
  };
}
