"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Gauge, Grid3X3, HelpCircle, LayoutDashboard, ListTree, Pencil, Settings, Upload, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import podcastCover from "@/assets/podcast-cover.jpg";

const sideNav = [
  { label: "Dashboard", icon: LayoutDashboard, href: "/dashboard" },
  { label: "Analytics", icon: Gauge, href: "/analytics" },
  { label: "Ads", icon: ListTree, href: "/ads" },
  { label: "Channels", icon: Grid3X3, href: "/channels" },
  { label: "Import", icon: Upload, href: "/import" },
  { label: "Settings", icon: Settings, href: "/settings" },
];

export function AdsSidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-[var(--ads-header-h)] flex h-[calc(100dvh-var(--ads-header-h)-var(--ads-footer-h))] min-h-0 w-[var(--ads-sidebar-w)] shrink-0 flex-col justify-between overflow-y-auto border-r border-border bg-sidebar p-[var(--ads-panel-p)]">
      <div className="space-y-8">
        <div className="space-y-4">
          <Button asChild variant="sidebarAction" size="sm" className="h-[var(--ads-size-44)] w-full rounded-md font-medium [font-family:Inter,sans-serif] text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]">
            <Link href="/import">Create an episode</Link>
          </Button>

          <div className="flex w-full items-center gap-[var(--ads-gap-18)] rounded-lg border border-border bg-panel px-[var(--ads-chip-px)] py-[var(--ads-chip-py)] text-left shadow-soft">
            <div className="h-[var(--ads-size-36)] w-[var(--ads-size-36w)] shrink-0 overflow-hidden rounded-[4px] bg-surface-subtle">
              <img src={podcastCover.src} alt="The Diary of a CEO" className="h-full w-full object-cover" />
            </div>
            <span className="min-w-0 flex-1 truncate text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-sidebar-foreground">The Diary Of A CEO</span>
            <ChevronDown className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)] shrink-0 text-muted-foreground" />
          </div>
        </div>

        <nav className="space-y-8 px-8">
          {sideNav.map(({ label, icon: Icon, href }) => {
            const active =
              href === "/ads"
                ? pathname === "/ads" || pathname.startsWith("/episodes/")
                : pathname === href;

            return (
              <Link
                key={label}
                href={href}
                className={cn(
                  "flex w-full items-center gap-[var(--ads-gap-24)] text-left text-[length:var(--ads-nav-size)] font-bold leading-[var(--ads-nav-leading)] transition-colors",
                  active
                    ? "text-sidebar-foreground"
                    : "text-sidebar-muted hover:text-sidebar-foreground",
                )}
              >
                <Icon
                  className={cn(
                    "h-[var(--ads-size-22)] w-[var(--ads-size-22w)] shrink-0",
                    active && "text-sidebar-foreground",
                  )}
                />
                <span className="truncate">{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-4">
        <div className="rounded-2xl border border-border bg-panel p-3 shadow-soft">
          <div className="mb-2 flex items-center justify-between gap-2 text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-muted-foreground">
            <span className="truncate">Weekly plays</span>
            <span className="shrink-0 text-positive">↑ 17%</span>
          </div>
          <div className="text-[length:var(--ads-brand-size)] font-extrabold leading-[var(--ads-brand-leading)] tracking-tight text-foreground">738,849</div>
          <div className="mt-3 h-[var(--ads-size-100)] w-full overflow-hidden rounded-xl bg-chart-bg">
            <svg viewBox="0 0 120 48" className="h-full w-full" fill="none" aria-hidden="true" preserveAspectRatio="none">
              <path d="M0 48L0 40L18 21L38 28L55 18L72 36L96 14L120 7V48H0Z" fill="hsl(var(--positive-soft))" />
              <path d="M0 40L18 21L38 28L55 18L72 36L96 14L120 7" stroke="hsl(var(--positive))" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border bg-panel px-[var(--ads-chip-px)] py-[var(--ads-row-py)] text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)]">
          <div className="flex items-center gap-2 text-sidebar-foreground">
            <div className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] rounded-full border border-border" />
            <span>Demo mode</span>
          </div>
          <div className="h-[var(--ads-size-18)] w-[var(--ads-gap-x)] rounded-full bg-zinc-300 p-[2px]">
            <div className="h-[var(--ads-size-14)] w-[var(--ads-size-22w)] rounded-full bg-white" />
          </div>
        </div>

        <div className="space-y-4 px-8 text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-sidebar-muted">
          <div className="flex items-center gap-3"><UserPlus className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] shrink-0" /> <span className="truncate">Invite your team</span></div>
          <div className="flex items-center gap-3"><Pencil className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] shrink-0" /> <span className="truncate">Give feedback</span></div>
          <div className="flex items-center gap-3"><HelpCircle className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] shrink-0" /> <span className="truncate">Help &amp; support</span></div>
        </div>
      </div>
    </aside>
  );
}
