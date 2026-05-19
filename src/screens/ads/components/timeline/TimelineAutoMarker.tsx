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
        "flex h-full w-full flex-col items-center justify-between overflow-hidden rounded-[6px] bg-timeline-auto-block px-[var(--ads-row-px)] py-[var(--ads-row-py)]",
        isSelected && "ring-1 ring-green-900/60",
      )}
    >
      <div className="flex h-[13px] w-[13px] items-center justify-center rounded-[3.5px] border border-[#166534] bg-transparent">
        <AutoMarkerIcon className="h-[7.2px] w-[6.185px]" />
      </div>
      <GripVerticalDots
        className="h-4 w-4"
        stroke="#166534"
        strokeWidth={2}
      />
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
