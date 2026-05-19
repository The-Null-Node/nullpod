import Image from "next/image";
import { Bell, ChevronDown, Settings } from "lucide-react";
import podcastCover from "@/assets/podcast-cover.jpg";

export function AdsHeader() {
  return (
    <header className="sticky top-0 z-40 flex h-[var(--ads-header-h)] shrink-0 items-center justify-between gap-[var(--ads-control-gap)] border-b border-border bg-background px-[var(--ads-page-px)]">
      <div className="flex min-w-0 items-center gap-4">
        <div className="flex h-[var(--ads-box-27h)] w-[var(--ads-box-35w)] shrink-0 items-center justify-center rounded-sm border border-border bg-panel">
          <div className="h-[var(--ads-box-13h)] w-[var(--ads-box-18w)] rotate-45 rounded-[3px] border border-foreground/60 bg-background" />
        </div>
        <span className="truncate text-[length:var(--ads-brand-size)] font-bold leading-[var(--ads-brand-leading)] tracking-tight">
          Vidpod
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-[var(--ads-control-gap)]">
        <button
          className="text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Settings"
        >
          <Settings className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)]" />
        </button>
        <button
          className="relative text-muted-foreground transition-colors hover:text-foreground"
          aria-label="Notifications"
        >
          <Bell className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)]" />
          <span className="absolute -right-0.5 -top-0.5 h-[var(--ads-size-8)] w-[var(--ads-size-8)] rounded-full bg-notification" />
        </button>
        <button className="flex items-center gap-[var(--ads-gap-12)] rounded-lg border border-border bg-panel px-[var(--ads-chip-px)] py-[var(--ads-chip-py)] shadow-soft transition-colors hover:bg-surface-subtle">
          <div className="relative h-[var(--ads-size-36)] w-[var(--ads-size-36w)] shrink-0 overflow-hidden rounded-full bg-surface-subtle">
            <Image
              src={podcastCover}
              alt="Emma Warren"
              fill
              sizes="25px"
              className="object-cover"
            />
          </div>
          <span className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)]">
            Emma Warren
          </span>
          <ChevronDown className="h-[var(--ads-size-18)] w-[var(--ads-size-18w)] text-muted-foreground" />
        </button>
      </div>
    </header>
  );
}
