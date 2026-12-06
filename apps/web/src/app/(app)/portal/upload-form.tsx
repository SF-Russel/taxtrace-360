"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { uploadRegistry, type FormState } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-11 rounded-sm bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? "Importing..." : "Import CSV"}
    </button>
  );
}

export function UploadForm() {
  const [state, formAction] = useActionState(uploadRegistry, null as FormState);

  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label htmlFor="file" className="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-muted">
          Registry CSV
        </label>
        <input
          id="file"
          name="file"
          type="file"
          accept=".csv,text/csv"
          required
          className="block w-full rounded-sm border border-line bg-paper px-3 py-2 text-sm text-ink file:mr-3 file:rounded-sm file:border-0 file:bg-[#e3efe7] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#1d5b3f]"
        />
        <p className="mt-2 text-xs leading-5 text-muted">
          Canonical columns are accepted, and common export headers are matched automatically.
          Download the{" "}
          <a href="/registry-template.csv" className="font-semibold text-accent underline">
            CSV template
          </a>
          .
        </p>
        <label className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted">
          <input
            type="checkbox"
            name="registryOnly"
            className="mt-0.5 h-4 w-4 rounded-sm border-line"
          />
          <span>
            This is the public business masterlist. It has no permit number, floor area, or
            turnover, so those values are generated or left at zero.
          </span>
        </label>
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

      <SubmitButton />
    </form>
  );
}
