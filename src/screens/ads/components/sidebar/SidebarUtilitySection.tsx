"use client";

import { useState } from "react";
import { Lightbulb } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import {
  SidebarDemoModeIcon,
  SidebarInviteTeamIcon,
  SidebarSupportIcon,
} from "../sidebar-icons";

export function SidebarUtilitySection() {
  const [isDemoModeOn, setIsDemoModeOn] = useState(false);

  return (
    <div className="flex w-full shrink-0 flex-col items-start justify-end gap-[var(--ads-sidebar-utility-gap)] px-8 text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-sidebar-muted">
      <div className="flex w-full items-center justify-between gap-3 text-sidebar-foreground">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <SidebarDemoModeIcon className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] shrink-0" />
          <span className="whitespace-nowrap">Demo mode</span>
        </div>
        <Switch
          checked={isDemoModeOn}
          onCheckedChange={setIsDemoModeOn}
          className="h-[var(--ads-sidebar-switch-h)] w-[var(--ads-sidebar-switch-w)] shrink-0 border border-border bg-zinc-300 data-[state=checked]:bg-zinc-900 data-[state=unchecked]:bg-zinc-300 [&>span]:h-[var(--ads-sidebar-switch-thumb)] [&>span]:w-[var(--ads-sidebar-switch-thumb)] [&>span]:bg-white [&>span]:shadow-sm data-[state=checked]:[&>span]:translate-x-4 data-[state=unchecked]:[&>span]:translate-x-0.5"
        />
      </div>

      <div className="flex items-center gap-3">
        <SidebarInviteTeamIcon className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] shrink-0" />
        <span className="truncate">Invite your team</span>
      </div>

      <div className="flex items-center gap-3">
        <Lightbulb className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] shrink-0" />
        <span className="truncate">Give feedback</span>
      </div>

      <div className="flex items-center gap-3">
        <SidebarSupportIcon className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] shrink-0" />
        <span className="truncate">Help &amp; support</span>
      </div>
    </div>
  );
}
