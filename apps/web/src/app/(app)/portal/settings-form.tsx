"use client";

import { useActionState } from "react";
import { updateSettings, type FormState } from "./actions";

export function SettingsForm({ radius, ratio }: { radius: number; ratio: number }) {
  const [state, formAction] = useActionState(updateSettings, null as FormState);

  return (
    <form action={formAction} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Cross-match radius (metres)
          </span>
          <input
            name="radius"
            type="number"
            min={5}
            max={100}
            step={1}
            defaultValue={radius}
            required
            className="min-h-11 w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink"
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
            Under-declaration ratio
          </span>
          <input
            name="ratio"
            type="number"
            min={1.1}
            max={5}
            step={0.05}
            defaultValue={ratio}
            required
            className="min-h-11 w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink"
          />
        </label>
      </div>
      <p className="text-xs leading-5 text-muted">
        A case opens only when the measured footprint reaches this multiple of the declared floor
        area. Changes apply to new evaluations, not existing cases.
      </p>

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
        Save policy settings
      </button>
    </form>
  );
}
