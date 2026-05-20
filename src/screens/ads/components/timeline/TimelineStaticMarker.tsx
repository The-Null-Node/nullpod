import Image from "next/image";
import { cn } from "@/lib/utils";
import type { TimelineStaticMarkerProps } from "@/screens/ads/types";
import { TimelineMarkerFrame } from "./TimelineMarkerFrame";
import { GripVerticalDots, StaticMarkerIcon } from "./TimelineVectorIcons";

export function TimelineStaticMarkerBody({
  staticAdId,
  adById,
  isSelected,
}: {
  staticAdId: string;
  adById: TimelineStaticMarkerProps["adById"];
  isSelected: boolean;
}) {
  const ad = adById[staticAdId];

  return (
    <div
      className={cn(
        "flex h-full w-full flex-col overflow-hidden rounded-[6px] bg-timeline-static-card",
        isSelected && "ring-1 ring-blue-900/60",
      )}
    >
      <div className="flex justify-center px-[var(--ads-row-px)] pt-[8px]">
        <div className="flex h-[13px] w-[13px] items-center justify-center rounded-[3.5px] border border-[#1E40AF]">
          <StaticMarkerIcon className="h-[7.495px] w-[5.705px]" />
        </div>
      </div>
      <div className="h-[15px] shrink-0" />
      <div className="relative h-[36px] w-full shrink-0 overflow-hidden border-y-2 border-[#18181B] bg-zinc-900/10">
        {ad ? (
          <Image
            alt={ad.title}
            src={ad.thumbnailUrl}
            fill
            sizes="66px"
            className="object-cover"
            unoptimized
          />
        ) : null}
      </div>
      <div className="flex-1 min-h-[9px]" />
      <div className="flex h-[22px] shrink-0 items-center justify-center px-[var(--ads-row-px)] pb-[8px]">
        <GripVerticalDots
          className="h-4 w-4"
          stroke="#1E40AF"
          strokeWidth={2}
        />
      </div>
    </div>
  );
}

// Matches Figma node `1:1893`: static markers are the only marker variant with
// a thumbnail strip, so they resolve their ad asset by id instead of sharing a
// generic label prop.
export function TimelineStaticMarker({
  staticAdId,
  adById,
  ...frameProps
}: TimelineStaticMarkerProps) {
  return (
    <TimelineMarkerFrame {...frameProps}>
      <TimelineStaticMarkerBody
        staticAdId={staticAdId}
        adById={adById}
        isSelected={frameProps.isSelected}
      />
    </TimelineMarkerFrame>
  );
}
