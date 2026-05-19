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
  { label: "Dashboard", icon: SidebarDashboardIcon, href: "/dashboard" },
  { label: "Analytics", icon: SidebarAnalyticsIcon, href: "/analytics" },
  { label: "Ads", icon: SidebarAdsIcon, href: "/ads" },
  { label: "Channels", icon: SidebarChannelsIcon, href: "/channels" },
  { label: "Import", icon: SidebarImportIcon, href: "/import" },
  { label: "Settings", icon: SidebarSettingsIcon, href: "/settings" },
];

export function AdsSidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-[var(--ads-header-h)] flex h-[calc(100dvh-var(--ads-header-h)-var(--ads-footer-h))] min-h-0 w-[var(--ads-sidebar-w)] shrink-0 overflow-y-auto border-r border-border bg-sidebar">
      <div className="flex min-h-full w-full flex-col gap-8 p-[var(--ads-panel-p)]">
        <div className="shrink-0 space-y-4">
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

        <nav className="shrink-0 space-y-8 px-8">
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

        <div className="mt-auto flex flex-col gap-6">
          <WeeklyPlaysSection />
          <SidebarUtilitySection />
        </div>
      </div>
    </aside>
  );
}
