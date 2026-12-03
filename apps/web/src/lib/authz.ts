import { redirect } from "next/navigation";
import { auth } from "@/auth";
import type { Role } from "@/lib/roles";

export async function requireSession() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  return session;
}

export async function requireRole(allowed: readonly Role[]) {
  const session = await requireSession();
  if (!allowed.includes(session.user.role)) redirect("/dashboard");
  return session;
}
