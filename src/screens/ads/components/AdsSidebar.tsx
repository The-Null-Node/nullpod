"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import podcastCover from "@/assets/podcast-cover.jpg";
import {
  SidebarAdsIcon,
  SidebarAnalyticsIcon,
  SidebarChannelsIcon,
  SidebarDashboardIcon,
  SidebarImportIcon,
  SidebarSettingsIcon,
} from "./sidebar-icons";
import { WeeklyPlaysSection } from "./sidebar/WeeklyPlaysSection";
import { SidebarUtilitySection } from "./sidebar/SidebarUtilitySection";

const sideNav = [
  { label: "Dashboard", icon: SidebarDashboardIcon, href: "/dashboard", enabled: false },
  { label: "Analytics", icon: SidebarAnalyticsIcon, href: "/analytics", enabled: false },
  { label: "Ads", icon: SidebarAdsIcon, href: "/ads", enabled: true },
  { label: "Channels", icon: SidebarChannelsIcon, href: "/channels", enabled: false },
  { label: "Import", icon: SidebarImportIcon, href: "/import", enabled: true },
  { label: "Settings", icon: SidebarSettingsIcon, href: "/settings", enabled: false },
];

export function AdsSidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-[var(--ads-header-h)] flex h-[calc(100dvh-var(--ads-header-h)-var(--ads-footer-h))] min-h-0 w-[var(--ads-sidebar-w)] shrink-0 overflow-y-auto border-r border-border bg-sidebar">
      <div className="flex min-h-full w-full flex-col p-[var(--ads-panel-p)]">
        <div className="shrink-0">
          <div className="flex flex-col gap-[var(--ads-sidebar-top-group-gap)]">
            <div className="space-y-4">
              <Button
                asChild
                variant="sidebarAction"
                size="sm"
                className="h-[var(--ads-size-44)] w-full rounded-md font-medium [font-family:Inter,sans-serif] text-[length:var(--ads-small-size)] leading-[var(--ads-small-leading)]"
              >
                <Link href="/import">Create an episode</Link>
              </Button>

              <div className="flex w-full items-center gap-[var(--ads-gap-18)] rounded-lg border border-border bg-panel px-[var(--ads-chip-px)] py-[var(--ads-chip-py)] text-left shadow-soft">
                <div className="relative h-[var(--ads-size-36)] w-[var(--ads-size-36w)] shrink-0 overflow-hidden rounded-[4px] bg-surface-subtle">
                  <Image
                    src={podcastCover}
                    alt="The Diary of a CEO"
                    fill
                    sizes="30px"
                    className="object-cover"
                  />
                </div>
                <span className="min-w-0 flex-1 truncate text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-sidebar-foreground">
                  The Diary Of A CEO
                </span>
                <ChevronDown className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)] shrink-0 text-muted-foreground" />
              </div>
            </div>

            <nav className="shrink-0 space-y-[var(--ads-sidebar-nav-gap)] px-8">
              {sideNav.map(({ label, icon: Icon, href, enabled }) => {
                const active =
                  href === "/ads"
                    ? pathname === "/ads" || pathname.startsWith("/episodes/")
                    : pathname === href;

                const content = (
                  <>
                    <Icon
                      className={cn(
                        "h-[var(--ads-size-22)] w-[var(--ads-size-22w)] shrink-0",
                        active ? "text-sidebar-foreground" : "text-sidebar-muted",
                      )}
                    />
                    <span className="truncate">{label}</span>
                  </>
                );

                const className = cn(
                  "flex w-full items-center gap-[var(--ads-gap-24)] text-left text-[length:var(--ads-nav-size)] font-bold leading-[var(--ads-nav-leading)] transition-colors",
                  active
                    ? "text-sidebar-foreground"
                    : enabled
                      ? "text-sidebar-muted hover:text-sidebar-foreground"
                      : "cursor-not-allowed text-sidebar-muted/55",
                );

                if (!enabled) {
                  return (
                    <div
                      key={label}
                      aria-disabled="true"
                      className={className}
                    >
                      {content}
                    </div>
                  );
                }

                return (
                  <Link key={label} href={href} className={className}>
                    {content}
                  </Link>
                );
              })}
            </nav>
          </div>
        </div>

        <div className="h-[var(--ads-sidebar-group-gap)] shrink-0" />

        <div className="shrink-0">
          <WeeklyPlaysSection />
        </div>

        <div className="flex-1 min-h-[var(--ads-sidebar-group-gap)]" />

        <div className="shrink-0">
          <SidebarUtilitySection />
        </div>
      </div>
    </aside>
  );
}
