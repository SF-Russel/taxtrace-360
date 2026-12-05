"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { caseStatusLabels, type CaseStatus } from "@/lib/cases";
import { transitionCase, type TransitionState } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-11 w-full rounded-sm bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink transition-colors hover:bg-[#175638] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? "Saving..." : "Record decision"}
    </button>
  );
}

export function TransitionForm({
  caseId,
  current,
  options,
}: {
  caseId: number;
  current: CaseStatus;
  options: readonly CaseStatus[];
}) {
  const [state, formAction] = useActionState(transitionCase, null as TransitionState);

  if (options.length === 0) {
    return (
      <p className="text-sm leading-6 text-muted">
        This case is at a final state. No further transitions are allowed.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="caseId" value={caseId} />
      <div>
        <label htmlFor="status" className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Next status
        </label>
        <select
          id="status"
          name="status"
          defaultValue={options[0]}
          className="min-h-11 w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink"
        >
          {options.map((option) => (
            <option key={option} value={option}>
              {caseStatusLabels[option]}
            </option>
          ))}
        </select>
        <p className="mt-1 text-xs leading-5 text-muted">
          Current: {caseStatusLabels[current]}
        </p>
      </div>

      <div>
        <label htmlFor="note" className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Decision note
        </label>
        <textarea
          id="note"
          name="note"
          rows={3}
          className="w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink"
          placeholder="What did you check, and why is this the right decision?"
        />
      </div>

      {state?.error ? (
        <p role="alert" className="rounded-sm border border-warn/30 bg-[#fbf1e4] px-3 py-2 text-sm text-warn">
          {state.error}
        </p>
      ) : null}
      {state?.ok ? (
        <p role="status" className="rounded-sm border border-[#c9d8cc] bg-[#e8f0e9] px-3 py-2 text-sm text-[#1d5a3a]">
          Decision recorded.
        </p>
      ) : null}

      <SubmitButton />
    </form>
  );
}
