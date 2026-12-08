"use server";

import { headers } from "next/headers";
import { AuthError } from "next-auth";
import { signIn } from "@/auth";
import { checkThrottle, recordFailure, recordSuccess } from "@/lib/throttle";

export type LoginState = { error: string } | null;

async function clientAddress(): Promise<string> {
  const list = await headers();
  const forwarded = list.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  return list.get("x-real-ip") ?? "local";
}

function isRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")
  );
}

export async function login(_previous: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const ip = await clientAddress();
  const throttle = checkThrottle(ip, email);
  if (!throttle.allowed) {
    const minutes = Math.max(1, Math.ceil(throttle.retryAfterSeconds / 60));
    return { error: `Too many sign-in attempts. Try again in about ${minutes} minute(s).` };
  }

  try {
    await signIn("credentials", {
      email,
      password: String(formData.get("password") ?? ""),
      redirectTo: "/dashboard",
    });
    recordSuccess(email);
    return null;
  } catch (error) {
    if (isRedirectError(error)) {
      recordSuccess(email);
      throw error;
    }
    if (error instanceof AuthError) {
      recordFailure(ip, email);
      return { error: "That email and password do not match an account." };
    }
    throw error;
  }
}
