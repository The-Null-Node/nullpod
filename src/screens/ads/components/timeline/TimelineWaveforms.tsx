import {
  TIMELINE_WAVEFORM_BAR_GAP_PX,
  TIMELINE_WAVEFORM_BAR_WIDTH_PX,
  TIMELINE_WAVEFORM_HEIGHT_SCALE,
} from "@/screens/ads/constants";

type TimelineWaveformsProps = {
  samples: number[];
  widthPx: number;
};

// Pink spans own their waveform lines so each segment can stay full-height while
// keeping the visible bars capped to half the marker/span height.
export function TimelineWaveforms({ samples, widthPx }: TimelineWaveformsProps) {
  if (!samples.length) {
    return null;
  }

  const barsToRender = Math.max(
    1,
    Math.floor(widthPx / (TIMELINE_WAVEFORM_BAR_WIDTH_PX + TIMELINE_WAVEFORM_BAR_GAP_PX)),
  );
  const resampled =
    samples.length <= barsToRender
      ? samples
      : Array.from({ length: barsToRender }, (_, index) => {
          const start = Math.floor((index / barsToRender) * samples.length);
          const end = Math.max(start + 1, Math.floor(((index + 1) / barsToRender) * samples.length));
          const bucket = samples.slice(start, end);
          return bucket.reduce((sum, value) => sum + value, 0) / bucket.length;
        });

  return (
    <div className="absolute inset-x-0 bottom-0 h-1/2 overflow-hidden rounded-b-[6px]">
      <div className="flex h-full items-end px-px" style={{ gap: `${TIMELINE_WAVEFORM_BAR_GAP_PX}px` }}>
        {resampled.map((sample, index) => (
          <span
            key={`wave-${index}`}
            className="shrink-0 rounded-full bg-white/35"
            style={{
              width: `${TIMELINE_WAVEFORM_BAR_WIDTH_PX}px`,
              height: `${Math.min(100, Math.max(10, sample * 100 * TIMELINE_WAVEFORM_HEIGHT_SCALE))}%`,
              opacity: 0.34,
            }}
          />
        ))}
      </div>
    </div>
  );
}
