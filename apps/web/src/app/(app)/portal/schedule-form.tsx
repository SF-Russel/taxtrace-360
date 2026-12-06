"use client";

import { useActionState } from "react";
import { peso } from "@/lib/format";
import { taxCategoryLabel } from "@/lib/categories";
import { updateSchedule, type FormState } from "./actions";

export type ScheduleBracket = {
  id: number;
  category: string;
  label: string;
  min_gross: string;
  max_gross: string | null;
  base_tax: string;
  marginal_rate: string;
};

type Group = {
  category: string;
  brackets: ScheduleBracket[];
};

function groupBrackets(brackets: ScheduleBracket[]): Group[] {
  const groups: Group[] = [];
  for (const bracket of brackets) {
    const last = groups.at(-1);
    if (last && last.category === bracket.category) {
      last.brackets.push(bracket);
    } else {
      groups.push({ category: bracket.category, brackets: [bracket] });
    }
  }
  return groups;
}

export function ScheduleForm({ brackets }: { brackets: ScheduleBracket[] }) {
  const [state, formAction] = useActionState(updateSchedule, null as FormState);
  const groups = groupBrackets(brackets);

  return (
    <form action={formAction} className="space-y-3">
      {groups.map((group) => (
        <details
          key={group.category}
          open={group.category === "retailer_other"}
          className="rounded-sm border border-line bg-paper"
        >
          <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-ink">
            {taxCategoryLabel(group.category)}
            <span className="ml-2 text-xs font-normal text-muted">
              {group.brackets.length} brackets
            </span>
          </summary>
          <div className="overflow-x-auto border-t border-line px-4 pb-4">
            <table className="w-full min-w-[38rem] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-[0.12em] text-muted">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-semibold">Bracket</th>
                  <th scope="col" className="py-2 pr-3 text-right font-semibold">Base tax (₱)</th>
                  <th scope="col" className="py-2 text-right font-semibold">Rate on excess (%)</th>
                </tr>
              </thead>
              <tbody>
                {group.brackets.map((bracket) => (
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
                        aria-label={`Base tax for ${taxCategoryLabel(bracket.category)} ${bracket.label}`}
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
                        aria-label={`Marginal rate for ${taxCategoryLabel(bracket.category)} ${bracket.label}`}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}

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
