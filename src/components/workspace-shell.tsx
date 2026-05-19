"use client";

import Link from "next/link";
import { Manrope } from "next/font/google";
import { usePathname } from "next/navigation";
import {
  Bell,
  Gauge,
  Grid3X3,
  HelpCircle,
  LayoutDashboard,
  ListTree,
  Pencil,
  Settings,
  Upload,
  UserPlus,
} from "lucide-react";
import { cn } from "@/lib/utils";

const manrope = Manrope({ subsets: ["latin"], weight: ["700"] });

const sideNav = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Analytics", href: "/analytics", icon: Gauge },
  { label: "Ads", href: "/ads", icon: ListTree },
  { label: "Channels", href: "/channels", icon: Grid3X3 },
  { label: "Import", href: "/import", icon: Upload },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <main className="min-h-screen bg-background text-foreground">
      <div className="flex min-h-screen flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border px-4 sm:px-5">
          <span className="truncate text-[15px] font-semibold tracking-tight">
            Vidpod
          </span>
          <div className="flex items-center gap-3">
            <Bell className="h-4 w-4 text-muted-foreground" />
            <Settings className="h-4 w-4 text-muted-foreground" />
          </div>
        </header>
        <div className="flex flex-1 min-w-0">
          <aside className="hidden w-[260px] shrink-0 flex-col border-r border-border bg-sidebar px-4 pb-5 pt-4 lg:flex">
            <div
              className={cn(
                manrope.className,
                "mb-4 px-3 text-[24px] font-bold leading-[32px] tracking-normal text-sidebar-foreground",
              )}
            >
              Vidpod
            </div>
            <nav className="space-y-1">
              {sideNav.map(({ label, href, icon: Icon }) => {
                const active = pathname === href;
                return (
                  <Link
                    key={label}
                    href={href}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-[14px] font-medium transition-colors",
                      active
                        ? "bg-surface-subtle text-sidebar-foreground"
                        : "text-sidebar-muted hover:bg-surface-subtle hover:text-sidebar-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="mt-auto space-y-2 pl-1 text-[12px] text-sidebar-muted">
              <div className="flex items-center gap-2">
                <UserPlus className="h-3.5 w-3.5 shrink-0" />{" "}
                <span>Invite your team</span>
              </div>
              <div className="flex items-center gap-2">
                <Pencil className="h-3.5 w-3.5 shrink-0" />{" "}
                <span>Give feedback</span>
              </div>
              <div className="flex items-center gap-2">
                <HelpCircle className="h-3.5 w-3.5 shrink-0" />{" "}
                <span>Help & support</span>
              </div>
            </div>
          </aside>
          <section className="flex-1 min-w-0 bg-surface">{children}</section>
        </div>
      </div>
    </main>
  );
}
