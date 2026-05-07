import { TimelineWaveforms } from "./TimelineWaveforms";

type TimelinePinkSpanProps = {
  leftPx: number;
  widthPx: number;
  samples: number[];
  terminal?: boolean;
};

// Figma models the track as alternating pink spans and marker blocks, not one
// continuous background. Each span owns the waveform lines that sit inside it.
export function TimelinePinkSpan({ leftPx, widthPx, samples, terminal = false }: TimelinePinkSpanProps) {
  return (
    <div
      className={terminal
        ? "absolute inset-y-0 z-10 overflow-hidden rounded-bl-[6px] rounded-tl-[6px] bg-timeline-main"
        : "absolute inset-y-0 z-10 overflow-hidden rounded-[6px] bg-timeline-main"}
      style={{ left: `${leftPx}px`, width: `${widthPx}px` }}
    >
      <TimelineWaveforms samples={samples} widthPx={widthPx} />
    </div>
  );
}
