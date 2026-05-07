import { cn } from "@/lib/utils";
import type { TimelineStaticMarkerProps } from "@/screens/ads/types";
import { TimelineMarkerFrame } from "./TimelineMarkerFrame";
import { GripVerticalDots, StaticMarkerIcon } from "./TimelineVectorIcons";

// Matches Figma node `1:1893`: static markers are the only marker variant with
// a thumbnail strip, so they resolve their ad asset by id instead of sharing a
// generic label prop.
export function TimelineStaticMarker({ staticAdId, adById, ...frameProps }: TimelineStaticMarkerProps) {
  const ad = adById[staticAdId];

  return (
    <TimelineMarkerFrame {...frameProps}>
      <div className={cn(
        "flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-[6px] bg-timeline-static-card px-[var(--ads-row-px)] py-[var(--ads-row-py)]",
        frameProps.isSelected && "ring-1 ring-blue-900/60",
      )}>
        <div className="flex h-[13px] w-[13px] items-center justify-center rounded-[3.5px] border border-[#1E40AF]">
          <StaticMarkerIcon className="h-[7.495px] w-[5.705px]" />
        </div>
        <div className="relative h-[36px] w-full overflow-hidden border-y-2 border-[#18181B] bg-zinc-900/10">
          {ad ? (
            <img alt={ad.title} className="h-full w-full object-cover" src={ad.thumbnailUrl} />
          ) : null}
        </div>
        <GripVerticalDots className="h-4 w-4" stroke="#1E40AF" strokeWidth={2} />
      </div>
    </TimelineMarkerFrame>
  );
}
