"use client";

import { useState } from "react";
import {
  computeIncentives,
  incentiveRulesAvailable,
  INCENTIVE_SOURCE,
  type IncentiveResult,
} from "@/lib/incentives";
import { peso } from "@/lib/format";

export function IncentiveCalculator() {
  const [declaredTax, setDeclaredTax] = useState("10000");
  const [greenBuilding, setGreenBuilding] = useState(false);
  const [localHires, setLocalHires] = useState("0");
  const [result, setResult] = useState<IncentiveResult | null>(null);

  if (!incentiveRulesAvailable) {
    return (
      <p className="rounded-sm border border-dashed border-line px-4 py-3 text-sm leading-6 text-muted">
        The calculator is disabled until the city supplies the incentive rules in Ordinance
        2017-033. No rate is guessed and no credit is computed. Source pending: {INCENTIVE_SOURCE}.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <form
        className="grid gap-4 sm:grid-cols-3"
        onSubmit={(event) => {
          event.preventDefault();
          setResult(
            computeIncentives({
              declaredTax: Number(declaredTax),
              greenBuilding,
              localHires: Number(localHires),
            }),
          );
        }}
      >
        <label className="text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Declared LBT (₱)
          </span>
          <input
            type="number"
            min={0}
            step="0.01"
            value={declaredTax}
            onChange={(event) => setDeclaredTax(event.target.value)}
            className="min-h-11 w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Local hires
          </span>
          <input
            type="number"
            min={0}
            step={1}
            value={localHires}
            onChange={(event) => setLocalHires(event.target.value)}
            className="min-h-11 w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="flex min-h-11 items-center gap-2 self-end text-sm text-ink">
          <input
            type="checkbox"
            checked={greenBuilding}
            onChange={(event) => setGreenBuilding(event.target.checked)}
            className="h-4 w-4 accent-[#1d6b48]"
          />
          Certified green building
        </label>
        <div className="sm:col-span-3">
          <button
            type="submit"
            className="min-h-10 rounded-sm border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink hover:border-[#9db2a4]"
          >
            Compute credits
          </button>
        </div>
      </form>

      {result ? (
        <div className="rounded-sm border border-line bg-paper p-4">
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-xs uppercase tracking-[0.12em] text-muted">Green credit</dt>
              <dd className="mt-1 font-semibold text-ink">{peso(result.greenCredit)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.12em] text-muted">Hiring credit</dt>
              <dd className="mt-1 font-semibold text-ink">{peso(result.hiringCredit)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-[0.12em] text-muted">Net after credits</dt>
              <dd className="mt-1 font-semibold text-ink">{peso(result.netTax)}</dd>
            </div>
          </dl>
          <ul className="mt-3 space-y-1 text-xs leading-5 text-muted">
            {result.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="rounded-sm border border-dashed border-line px-4 py-3 text-xs leading-5 text-muted">
        This calculator never creates a case.
      </p>
    </div>
  );
}
