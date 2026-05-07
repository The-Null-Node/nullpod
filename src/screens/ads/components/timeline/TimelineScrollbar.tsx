type TimelineScrollbarProps = {
  trackWidthPx: number;
  viewportWidth: number;
  scrollLeft: number;
};

export function TimelineScrollbar({ trackWidthPx, viewportWidth, scrollLeft }: TimelineScrollbarProps) {
  const railWidth = Math.max(0, viewportWidth);
  const thumbWidth =
    trackWidthPx <= 0 || viewportWidth <= 0
      ? 0
      : Math.min(railWidth, Math.max(24, (viewportWidth / trackWidthPx) * railWidth));
  const maxThumbTravel = Math.max(0, railWidth - thumbWidth);
  const maxScroll = Math.max(1, trackWidthPx - viewportWidth);
  const thumbLeft = maxThumbTravel * (scrollLeft / maxScroll);

  return (
    <div className="mt-3 min-w-0" style={{ width: `${railWidth}px` }}>
      <div className="h-2 overflow-hidden rounded-full bg-[#F4F4F5]">
        <div
          className="h-full rounded-full bg-[#E4E4E7]"
          style={{
            width: `${thumbWidth}px`,
            transform: `translateX(${thumbLeft}px)`,
          }}
        />
      </div>
    </div>
  );
}
