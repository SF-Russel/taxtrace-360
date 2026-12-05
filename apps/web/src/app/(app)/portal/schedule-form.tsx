"use client";

import { useActionState } from "react";
import { peso } from "@/lib/format";
import { updateSchedule, type FormState } from "./actions";

export type ScheduleBracket = {
  id: number;
  label: string;
  min_gross: string;
  max_gross: string | null;
  base_tax: string;
  marginal_rate: string;
};

export function ScheduleForm({ brackets }: { brackets: ScheduleBracket[] }) {
  const [state, formAction] = useActionState(updateSchedule, null as FormState);

  return (
    <form action={formAction} className="space-y-4">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[38rem] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-[0.12em] text-muted">
            <tr>
              <th scope="col" className="py-2 pr-3 font-semibold">Bracket</th>
              <th scope="col" className="py-2 pr-3 text-right font-semibold">Base tax (₱)</th>
              <th scope="col" className="py-2 text-right font-semibold">Rate on excess (%)</th>
            </tr>
          </thead>
          <tbody>
            {brackets.map((bracket) => (
              <tr key={bracket.id} className="border-b border-line/70 last:border-b-0">
                <td className="py-2.5 pr-3">
                  <input type="hidden" name="bracketId" value={bracket.id} />
                  <p className="font-semibold text-ink">{bracket.label}</p>
                  <p className="text-xs text-muted">
                    {peso(bracket.min_gross)} declared sales
                    {bracket.max_gross ? ` to ${peso(bracket.max_gross)}` : " and above"}
                  </p>
                </td>
                <td className="py-2.5 pr-3 text-right">
                  <input
                    name={`base_${bracket.id}`}
                    type="number"
                    min={0}
                    step="0.01"
                    defaultValue={Number(bracket.base_tax).toFixed(2)}
                    className="min-h-10 w-32 rounded-sm border border-line bg-paper px-2 py-1.5 text-right text-sm text-ink"
                    aria-label={`Base tax for ${bracket.label}`}
                  />
                </td>
                <td className="py-2.5 text-right">
                  <input
                    name={`rate_${bracket.id}`}
                    type="number"
                    min={0}
                    max={5}
                    step="0.001"
                    defaultValue={(Number(bracket.marginal_rate) * 100).toFixed(3)}
                    className="min-h-10 w-24 rounded-sm border border-line bg-paper px-2 py-1.5 text-right text-sm text-ink"
                    aria-label={`Marginal rate for ${bracket.label}`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {state?.error ? (
        <p role="alert" className="rounded-sm border border-warn/30 bg-[#fbf1e4] px-3 py-2 text-sm text-warn">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p role="status" className="rounded-sm border border-[#c9d8cc] bg-[#e8f0e9] px-3 py-2 text-sm text-[#1d5a3a]">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        className="min-h-10 rounded-sm border border-line bg-panel px-4 py-2 text-sm font-semibold text-ink hover:border-[#9db2a4]"
      >
        Save schedule
      </button>
    </form>
  );
}
