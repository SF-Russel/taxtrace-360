"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/(app)/actions";
import { roleLabels, type Role } from "@/lib/roles";

type NavItem = {
  href: string;
  label: string;
  roles: readonly Role[];
};

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", roles: ["bplo_staff", "auditor", "exec"] },
  { href: "/map", label: "Map", roles: ["bplo_staff", "auditor", "exec"] },
  { href: "/cases", label: "Audit cases", roles: ["bplo_staff", "auditor"] },
  { href: "/analytics", label: "Analytics", roles: ["auditor", "exec"] },
  { href: "/portal", label: "Staff portal", roles: ["bplo_staff"] },
];

type AppShellProps = {
  user: { name: string; email: string; role: Role };
  children: React.ReactNode;
};

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const visibleItems = navItems.filter((item) => item.roles.includes(user.role));

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="border-b border-line bg-[#14261d] text-[#eef3ea] lg:min-h-dvh lg:border-b-0 lg:border-r">
        <div className="flex items-center justify-between gap-4 px-5 py-4 lg:block lg:px-6 lg:py-7">
          <div>
            <Link href="/dashboard" className="font-serif text-xl tracking-tight">
              TaxTrace-360
            </Link>
            <p className="mt-1 hidden text-xs text-[#9fb3a5] lg:block">
              San Fernando, Pampanga
            </p>
          </div>
          <span className="rounded-sm border border-[#3b5345] px-2 py-1 text-[11px] uppercase tracking-[0.14em] text-[#a9bdae] lg:hidden">
            Phase 1
          </span>
        </div>

        <nav aria-label="Main" className="px-3 pb-3 lg:px-4 lg:pb-6">
          <ul className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {visibleItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href} className="shrink-0 lg:shrink">
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={[
                      "block min-h-11 whitespace-nowrap rounded-sm px-3 py-2.5 text-sm transition-colors",
                      active
                        ? "bg-[#263f32] font-semibold text-white"
                        : "text-[#c2d0c6] hover:bg-[#1d3328] hover:text-white",
                    ].join(" ")}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="hidden border-t border-[#33493c] px-6 py-5 lg:block">
          <p className="text-sm font-semibold text-[#eef3ea]">{user.name}</p>
          <p className="mt-0.5 break-all text-xs text-[#9fb3a5]">{user.email}</p>
          <p className="mt-3 text-[11px] uppercase tracking-[0.14em] text-[#8fa697]">
            {roleLabels[user.role]}
          </p>
          <form action={logout} className="mt-4">
            <button
              type="submit"
              className="min-h-9 rounded-sm border border-[#3b5345] px-3 py-1.5 text-xs font-semibold text-[#dbe5dc] transition-colors hover:border-[#6b8574] hover:text-white"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between gap-4 border-b border-line bg-panel px-5 py-3 lg:hidden">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ink">{user.name}</p>
            <p className="truncate text-xs text-muted">{roleLabels[user.role]}</p>
          </div>
          <form action={logout}>
            <button
              type="submit"
              className="min-h-9 rounded-sm border border-line px-3 py-1.5 text-xs font-semibold text-ink"
            >
              Sign out
            </button>
          </form>
        </header>

        <main className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8 lg:py-10">{children}</main>
      </div>
    </div>
  );
}
