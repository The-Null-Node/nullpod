import { PlayheadGripIcon } from "./TimelineVectorIcons";

type TimelinePlayheadProps = {
  playheadPx: number;
  onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onLostPointerCapture: () => void;
};

// The playhead must win every stacking conflict so the handle can sit above the
// track body, pink spans, and marker blocks exactly like the Figma group `1:1914`.
// The red 32x32 handle contains the exact 16x16 `grip-vertical` vector.
export function TimelinePlayhead({
  playheadPx,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onLostPointerCapture,
}: TimelinePlayheadProps) {
  return (
    <div
      className="absolute z-50 w-[var(--ads-playhead-handle-size)] -translate-x-1/2 cursor-ew-resize"
      style={{
        left: `${playheadPx}px`,
        top: "0",
        height: "100%",
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      onLostPointerCapture={onLostPointerCapture}
    >
      <div className="absolute left-1/2 top-[var(--ads-playhead-line-offset)] h-[calc(100%-var(--ads-playhead-line-offset))] w-[var(--ads-playhead-line-width)] -translate-x-1/2 bg-[#EF4444]" />
      <div className="absolute left-0 top-0 flex h-[var(--ads-playhead-handle-size)] w-[var(--ads-playhead-handle-size)] items-center justify-center rounded-[6px] border border-[#EF4444] bg-[#EF4444] p-[var(--ads-playhead-handle-padding)] text-white">
        <PlayheadGripIcon className="h-4 w-4" />
      </div>
    </div>
  );
}
