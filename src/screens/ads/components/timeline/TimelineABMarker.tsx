import { cn } from "@/lib/utils";
import type { TimelineABMarkerProps } from "@/screens/ads/types";
import { TimelineMarkerFrame } from "./TimelineMarkerFrame";
import { ABMarkerIcon, GripVerticalDots } from "./TimelineVectorIcons";

export function TimelineABMarkerBody({ isSelected }: { isSelected: boolean }) {
  return (
    <div
      className={cn(
        "flex h-full w-full flex-col overflow-hidden rounded-[6px] bg-timeline-ab-card",
        isSelected && "ring-1 ring-orange-900/60",
      )}
    >
      <div className="flex justify-center px-[var(--ads-row-px)] pt-[8px]">
        <div className="flex h-[13px] min-w-[23.5167px] items-center justify-center rounded-[3.5px] border border-[#9A3412] px-[4px]">
          <ABMarkerIcon className="h-[7.2px] w-[16.517px]" />
        </div>
      </div>
      <div className="flex-1 min-h-[9px]" />
      <div className="flex h-[22px] shrink-0 items-center justify-center px-[var(--ads-row-px)]">
        <GripVerticalDots
          className="h-4 w-4"
          stroke="#9A3412"
          strokeWidth={2}
        />
      </div>
    </div>
  );
}

// Matches Figma node `1:1904`: the A/B marker keeps a compact badge+grip body,
// but still receives the linked ad ids so downstream behavior can inspect the
// compared assets without bloating the generic timeline contract.
export function TimelineABMarker({
  abAdIds,
  adById,
  ...frameProps
}: TimelineABMarkerProps) {
  void abAdIds;
  void adById;

  return (
    <TimelineMarkerFrame {...frameProps}>
      <TimelineABMarkerBody isSelected={frameProps.isSelected} />
    </TimelineMarkerFrame>
  );
}
