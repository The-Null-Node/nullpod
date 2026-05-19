import { useRef } from "react";

type TimelineScrollbarProps = {
  trackWidthPx: number;
  viewportWidth: number;
  scrollLeft: number;
  onScrollLeftChange: (nextScrollLeft: number) => void;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

export function TimelineScrollbar({
  trackWidthPx,
  viewportWidth,
  scrollLeft,
  onScrollLeftChange,
}: TimelineScrollbarProps) {
  const dragStateRef = useRef<{
    startClientX: number;
    startScrollLeft: number;
  } | null>(null);
  const railWidth = Math.max(0, viewportWidth);
  const thumbWidth =
    trackWidthPx <= 0 || viewportWidth <= 0
      ? 0
      : Math.min(railWidth, Math.max(24, (viewportWidth / trackWidthPx) * railWidth));
  const maxThumbTravel = Math.max(0, railWidth - thumbWidth);
  const maxScroll = Math.max(0, trackWidthPx - viewportWidth);
  const thumbLeft =
    maxScroll <= 0 || maxThumbTravel <= 0
      ? 0
      : maxThumbTravel * (scrollLeft / maxScroll);

  const resolveScrollLeftFromThumbLeft = (nextThumbLeft: number) => {
    if (maxThumbTravel <= 0 || maxScroll <= 0) return 0;
    return (nextThumbLeft / maxThumbTravel) * maxScroll;
  };

  const updateFromRailClientX = (clientX: number, rect: DOMRect) => {
    const pointerX = clientX - rect.left;
    const nextThumbLeft = clamp(pointerX - thumbWidth / 2, 0, maxThumbTravel);
    onScrollLeftChange(resolveScrollLeftFromThumbLeft(nextThumbLeft));
  };

  return (
    <div className="mt-3 min-w-0" style={{ width: `${railWidth}px` }}>
      <div
        className="h-2 overflow-hidden rounded-full bg-[#F4F4F5] cursor-pointer"
        onPointerDown={(event) => {
          updateFromRailClientX(event.clientX, event.currentTarget.getBoundingClientRect());
        }}
      >
        <div
          className="h-full rounded-full bg-[#E4E4E7] cursor-ew-resize"
          style={{
            width: `${thumbWidth}px`,
            transform: `translateX(${thumbLeft}px)`,
          }}
          onPointerDown={(event) => {
            event.stopPropagation();
            (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
            dragStateRef.current = {
              startClientX: event.clientX,
              startScrollLeft: scrollLeft,
            };
          }}
          onPointerMove={(event) => {
            const dragState = dragStateRef.current;
            if (!dragState) return;

            const startThumbLeft =
              maxScroll <= 0 || maxThumbTravel <= 0
                ? 0
                : (dragState.startScrollLeft / maxScroll) * maxThumbTravel;
            const nextThumbLeft = clamp(
              startThumbLeft + (event.clientX - dragState.startClientX),
              0,
              maxThumbTravel,
            );
            onScrollLeftChange(resolveScrollLeftFromThumbLeft(nextThumbLeft));
          }}
          onPointerUp={() => {
            dragStateRef.current = null;
          }}
          onPointerCancel={() => {
            dragStateRef.current = null;
          }}
          onLostPointerCapture={() => {
            dragStateRef.current = null;
          }}
        />
      </div>
    </div>
  );
}
