"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { login, type LoginState } from "./actions";

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-2 inline-flex min-h-11 w-full items-center justify-center rounded-sm bg-accent px-4 py-3 text-sm font-semibold text-accent-ink transition-colors hover:bg-[#175638] disabled:cursor-not-allowed disabled:opacity-70"
    >
      {pending ? "Signing in..." : "Sign in"}
    </button>
  );
}

const initialState: LoginState = null;

export function LoginForm() {
  const [state, formAction] = useActionState(login, initialState);

  return (
    <form action={formAction} className="space-y-5" noValidate>
      <div className="space-y-2">
        <label htmlFor="email" className="block text-sm font-semibold text-ink">
          Work email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className="min-h-11 w-full rounded-sm border border-line bg-panel px-3 py-2.5 text-sm text-ink placeholder:text-muted/70"
          placeholder="name@csfp.gov.ph"
        />
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="block text-sm font-semibold text-ink">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          minLength={8}
          className="min-h-11 w-full rounded-sm border border-line bg-panel px-3 py-2.5 text-sm text-ink"
        />
      </div>

      {state?.error ? (
        <p
          role="alert"
          className="rounded-sm border border-warn/30 bg-[#fbf1e4] px-3 py-2 text-sm text-warn"
        >
          {state.error}
        </p>
      ) : null}

      <SubmitButton />
    </form>
  );
}
