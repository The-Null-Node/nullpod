import { useSyncExternalStore } from "react";
import type { TransientStore } from "./createTransientStore";

export type TimelineRulerSegment = {
  startPx: number;
  widthPx: number;
  label: string;
  minorTickCount: number;
};

export type TimelineRulerDecoration =
  | {
      markerId: string;
      kind: "auto";
      centerPx: number;
    }
  | {
      markerId: string;
      kind: "a_b";
      centerPx: number;
    };

type TimelineRulerProps = {
  segments: TimelineRulerSegment[];
  decorations: TimelineRulerDecoration[];
  decorationPreviewStore: TransientStore<TimelineRulerDecoration | null>;
  widthPx: number;
  onSeekPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onSeekPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onSeekPointerUp: () => void;
  onSeekPointerCancel: () => void;
  onSeekPointerCaptureLost: () => void;
};

function RulerAutoDecoration() {
  return (
    <div className="relative z-20 h-2 w-[44.4147px] overflow-hidden">
      <div className="absolute left-0 top-[-7.1494px] h-[14.8049px] w-[40.0195px] bg-white" />
      <div className="absolute left-0 top-[-7.1494px] h-[14.8049px] w-[14.8049px]">
        <div className="absolute left-[2.16795px] top-[2.16795px] h-[10.469px] w-[10.469px] rotate-45 border-l-[0.8px] border-t-[0.8px] border-[#D4D4D8] bg-[#D9D9D9]" />
      </div>
      <div className="absolute left-[14.8049px] top-[-7.1494px] h-[14.8049px] w-[14.8049px]">
        <div className="absolute left-[2.16795px] top-[2.16795px] h-[10.469px] w-[10.469px] rotate-45 border-l-[0.8px] border-t-[0.8px] border-[#D4D4D8] bg-[#D9D9D9]" />
      </div>
      <div className="absolute left-[29.6098px] top-[-7.1494px] h-[14.8049px] w-[14.8049px]">
        <div className="absolute left-[2.16795px] top-[2.16795px] h-[10.469px] w-[10.469px] rotate-45 border-l-[0.8px] border-t-[0.8px] border-[#D4D4D8] bg-[#D9D9D9]" />
      </div>
    </div>
  );
}

function RulerABDecoration() {
  return (
    <svg
      width="44"
      height="8"
      viewBox="0 0 44 8"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect width="44" height="8" fill="#D4D4D8" />
    </svg>
  );
}

function MinorTickRail({ widthPx, minorTickCount }: { widthPx: number; minorTickCount: number }) {
  const spacing = widthPx / (minorTickCount + 1);

  return (
    <div className="relative h-2 w-full">
      {Array.from({ length: minorTickCount }, (_, index) => (
        <span
          key={`minor-tick-${index}`}
          className="absolute top-0 h-2 w-px bg-[#D4D4D8]"
          style={{ left: `${Math.round(spacing * (index + 1))}px` }}
        />
      ))}
    </div>
  );
}

// The ruler is a strip of minute segments. Decorations are driven by marker kinds,
// not hard-coded timestamps, so moving an Auto/A-B marker moves its authored
// ruler overlay with it.
export function TimelineRuler({
  segments,
  decorations,
  decorationPreviewStore,
  widthPx,
  onSeekPointerDown,
  onSeekPointerMove,
  onSeekPointerUp,
  onSeekPointerCancel,
  onSeekPointerCaptureLost,
}: TimelineRulerProps) {
  const decorationPreview = useSyncExternalStore(
    decorationPreviewStore.subscribe,
    decorationPreviewStore.getSnapshot,
    decorationPreviewStore.getSnapshot,
  );
  const mergedDecorations = [
    ...decorations,
    ...(decorationPreview ? [decorationPreview] : []),
  ].filter(
    (decoration, index, all) =>
      all.findLastIndex((entry) => entry.markerId === decoration.markerId) === index,
  );

  return (
    <div
      className="relative mt-2 h-[54px] border-r border-[#D4D4D8]"
      style={{ width: `${widthPx}px` }}
      onPointerDown={onSeekPointerDown}
      onPointerMove={onSeekPointerMove}
      onPointerUp={onSeekPointerUp}
      onPointerCancel={onSeekPointerCancel}
      onLostPointerCapture={onSeekPointerCaptureLost}
    >
      {segments.map((segment, index) => (
        <div
          key={`${segment.label}-${index}`}
          className="absolute top-0 flex h-[54px] flex-col items-center gap-[6px] border-l border-[#D4D4D8] pb-[14px]"
          style={{ left: `${segment.startPx}px`, width: `${segment.widthPx}px` }}
        >
          <MinorTickRail
            widthPx={segment.widthPx}
            minorTickCount={segment.minorTickCount}
          />
          <div className="w-full px-[8px] text-center">
            <span className="block truncate text-[10px] font-semibold leading-[12px] whitespace-nowrap text-[#71717A]">
              {segment.label}
            </span>
          </div>
        </div>
      ))}

      <div className="pointer-events-none absolute inset-0 z-20">
        {mergedDecorations.map((decoration, index) => {
          if (decoration.kind === "auto") {
            return (
              <div
                key={`ruler-auto-${index}`}
                className="absolute left-0 top-0"
                style={{ left: `${decoration.centerPx - 22.20735}px` }}
              >
                <RulerAutoDecoration />
              </div>
            );
          }

          return (
            <div
              key={`ruler-ab-${index}`}
              className="absolute left-0 top-0"
              style={{ transform: `translateX(${decoration.centerPx - 22}px)` }}
            >
              <RulerABDecoration />
            </div>
          );
        })}
      </div>
    </div>
  );
}
