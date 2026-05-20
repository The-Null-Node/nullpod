import { cn } from "@/lib/utils";
import type { TimelineAutoMarkerProps } from "@/screens/ads/types";
import { TimelineMarkerFrame } from "./TimelineMarkerFrame";
import { AutoMarkerIcon, GripVerticalDots } from "./TimelineVectorIcons";

export function TimelineAutoMarkerBody({
  isSelected,
}: {
  isSelected: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-full w-full flex-col overflow-hidden rounded-[6px] bg-timeline-auto-block",
        isSelected && "ring-1 ring-green-900/60",
      )}
    >
      <div className="flex justify-center px-[var(--ads-row-px)] pt-[8px]">
        <div className="flex h-[13px] w-[13px] items-center justify-center rounded-[3.5px] border border-[#166534] bg-transparent">
          <AutoMarkerIcon className="h-[7.2px] w-[6.185px]" />
        </div>
      </div>
      <div className="flex-1 min-h-[9px]" />
      <div className="flex h-[22px] shrink-0 items-center justify-center px-[var(--ads-row-px)]">
        <GripVerticalDots
          className="h-4 w-4"
          stroke="#166534"
          strokeWidth={2}
        />
      </div>
    </div>
  );
}

// Matches Figma node `1:1880`: icon badge at the top, grip at the bottom, no
// thumbnail strip or extra metadata.
export function TimelineAutoMarker(props: TimelineAutoMarkerProps) {
  return (
    <TimelineMarkerFrame {...props}>
      <TimelineAutoMarkerBody isSelected={props.isSelected} />
    </TimelineMarkerFrame>
  );
}
