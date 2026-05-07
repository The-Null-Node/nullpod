export type TimelineRulerTick = {
  xPx: number;
  label: string;
  major: boolean;
  showLabel: boolean;
};

type TimelineRulerProps = {
  ticks: TimelineRulerTick[];
  widthPx: number;
};

export function TimelineRuler({ ticks, widthPx }: TimelineRulerProps) {
  return (
    <div className="mt-2" style={{ width: `${widthPx}px` }}>
      <div className="relative h-[10px]">
        {ticks.map((tick, index) => (
          <span
            key={`tick-line-${index}`}
            className="absolute top-0 w-px bg-muted-foreground/55"
            style={{
              left: `${tick.xPx}px`,
              height: tick.major ? "10px" : "6px",
            }}
          />
        ))}
      </div>
      <div className="relative mt-1 h-[14px] text-[length:var(--ads-badge-size)] font-semibold leading-[var(--ads-badge-leading)] text-muted-foreground">
        {ticks
          .filter((tick) => tick.showLabel)
          .map((tick, index) => (
            <span
              key={`tick-label-${index}`}
              className="absolute top-0 whitespace-nowrap"
              style={{
                left: tick.xPx === 0 ? "0px" : `${tick.xPx}px`,
                transform: tick.xPx === 0 ? "none" : "translateX(-50%)",
              }}
            >
              {tick.label}
            </span>
          ))}
      </div>
    </div>
  );
}
