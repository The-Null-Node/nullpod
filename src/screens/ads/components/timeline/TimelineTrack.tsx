import { useRef, useState, type RefObject } from "react";
import { TIMELINE_MIN_MARKER_WIDTH_PX, TIMELINE_SEQUENCE_GAP_PX, TIMELINE_TRACK_CONTENT_INSET_PX } from "@/screens/ads/constants";
import type {
  TimelineAdMap,
  TimelineMarkerPreview,
  TimelinePreviewAnchor,
  TimelineRenderMarker,
} from "@/screens/ads/types";
import { TimelineABMarker } from "./TimelineABMarker";
import { TimelineAutoMarker } from "./TimelineAutoMarker";
import { TimelinePinkSpan } from "./TimelinePinkSpan";
import { TimelinePlayhead } from "./TimelinePlayhead";
import { TimelineStaticMarker } from "./TimelineStaticMarker";

type TimelineTrackProps = {
  timelineRef: RefObject<HTMLDivElement | null>;
  widthPx: number;
  durationMs: number;
  pixelsPerSecond: number;
  playheadPct: number;
  markers: TimelineRenderMarker[];
  samples: number[];
  adById: TimelineAdMap;
  setPlayhead: (playhead: number) => void;
  onSelectMarker: (id: string) => void;
  clampPreviewPosition: (id: string, desiredPosition: number) => number;
  getPreviewAnchor: (id: string, rawStartPct: number) => TimelinePreviewAnchor | null;
  onMarkerCommit: (
    id: string,
    rawStartPct: number,
    anchorTrail: TimelinePreviewAnchor[],
  ) => void;
};

type PinkSpan = {
  leftPx: number;
  widthPx: number;
  startMs: number;
  endMs: number;
};

type MarkerLayout = {
  marker: TimelineRenderMarker;
  startPx: number;
  widthPx: number;
  endPx: number;
};

function getMarkerWidthPx(marker: TimelineRenderMarker, pixelsPerSecond: number) {
  const kind = marker.kind === "a_b" ? "A/B" : marker.kind === "auto" ? "Auto" : "Static";
  return Math.max(
    TIMELINE_MIN_MARKER_WIDTH_PX[kind],
    (marker.durationMs / 1000) * pixelsPerSecond,
  );
}

function buildPinkSpans(layouts: MarkerLayout[], trackWidthPx: number, durationMs: number): PinkSpan[] {
  const spans: PinkSpan[] = [];
  let cursorPx = 0;

  for (const { startPx, endPx } of layouts) {
    const leftEdgePx = Math.max(0, startPx - TIMELINE_SEQUENCE_GAP_PX);
    const spanWidthPx = Math.max(0, leftEdgePx - cursorPx);
    if (spanWidthPx > 0) {
      const startMs = (cursorPx / trackWidthPx) * durationMs;
      const endMs = ((cursorPx + spanWidthPx) / trackWidthPx) * durationMs;
      spans.push({ leftPx: cursorPx, widthPx: spanWidthPx, startMs, endMs });
    }
    cursorPx = Math.min(trackWidthPx, endPx + TIMELINE_SEQUENCE_GAP_PX);
  }

  const trailingWidth = Math.max(0, trackWidthPx - cursorPx);
  if (trailingWidth > 0) {
    spans.push({
      leftPx: cursorPx,
      widthPx: trailingWidth,
      startMs: (cursorPx / trackWidthPx) * durationMs,
      endMs: durationMs,
    });
  }

  return spans;
}

function sliceSamplesForSpan(
  samples: number[],
  startMs: number,
  endMs: number,
  durationMs: number,
  targetBarCount: number,
) {
  if (!samples.length) return [0.35, 0.48, 0.28, 0.6, 0.4, 0.52];
  const start = Math.floor((startMs / durationMs) * samples.length);
  const end = Math.max(start + 1, Math.ceil((endMs / durationMs) * samples.length));
  const intervalSamples = samples.slice(start, end);
  if (intervalSamples.length <= targetBarCount) return intervalSamples;

  return Array.from({ length: targetBarCount }, (_, index) => {
    const intervalStart = Math.floor((index / targetBarCount) * intervalSamples.length);
    const intervalEnd = Math.max(intervalStart + 1, Math.floor(((index + 1) / targetBarCount) * intervalSamples.length));
    const bucket = intervalSamples.slice(intervalStart, intervalEnd);
    return bucket.reduce((sum, value) => sum + value, 0) / bucket.length;
  });
}

// The track is composed as alternating pink spans and marker blocks to match the
// Figma node structure rather than a single background with floating badges.
export function TimelineTrack({
  timelineRef,
  widthPx,
  durationMs,
  pixelsPerSecond,
  playheadPct,
  markers,
  samples,
  adById,
  setPlayhead,
  onSelectMarker,
  clampPreviewPosition,
  getPreviewAnchor,
  onMarkerCommit,
}: TimelineTrackProps) {
  const shellWidthPx = widthPx + TIMELINE_TRACK_CONTENT_INSET_PX * 2;
  const playheadPx = TIMELINE_TRACK_CONTENT_INSET_PX + (playheadPct / 100) * widthPx;
  const markerLayouts = markers.map((marker) => ({
    marker,
    startPx: (marker.startPct / 100) * widthPx,
    widthPx: getMarkerWidthPx(marker, pixelsPerSecond),
    endPx: (marker.startPct / 100) * widthPx + getMarkerWidthPx(marker, pixelsPerSecond),
  }));
  const [dragPreview, setDragPreview] = useState<TimelineMarkerPreview | null>(null);
  const slotLayouts = markerLayouts.map((layout) => {
    if (!dragPreview || dragPreview.markerId !== layout.marker.id) return layout;

    const slotBoundaryPx =
      dragPreview.anchorTrail[0]?.blockBoundaryPx ?? dragPreview.rawStartPx;

    return {
      ...layout,
      startPx: slotBoundaryPx,
      widthPx: 0,
      endPx: slotBoundaryPx,
    };
  });
  const spans = buildPinkSpans(
    [...slotLayouts].sort((a, b) => a.startPx - b.startPx || a.endPx - b.endPx),
    widthPx,
    durationMs,
  );
  const draggingPlayheadRef = useRef(false);

  const updatePlayheadFromClientX = (clientX: number) => {
    const rect = timelineRef.current?.getBoundingClientRect();
    if (!rect) return;
    const next = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    setPlayhead(next);
  };

  return (
    <div
      className="relative h-[var(--ads-track-shell-h)] min-h-[var(--ads-track-shell-h)] overflow-visible"
      style={{ width: `${shellWidthPx}px` }}
    >
      <div
        className="absolute inset-x-0 bottom-0 h-[var(--ads-track-frame-h)] rounded-[8px] border-2 border-timeline-outline bg-zinc-900"
      >
        <div
          ref={timelineRef}
          className="absolute left-[var(--ads-track-content-inset-x)] right-[var(--ads-track-content-inset-x)] top-[var(--ads-track-content-inset-y)] bottom-[var(--ads-track-content-inset-y)]"
        >
          {spans.map((span, index) => (
            <TimelinePinkSpan
              key={`pink-span-${index}`}
              leftPx={span.leftPx}
              widthPx={span.widthPx}
              terminal={index === spans.length - 1}
              samples={sliceSamplesForSpan(
                samples,
                span.startMs,
                span.endMs,
                durationMs,
                Math.max(1, Math.floor(span.widthPx / 2)),
              )}
            />
          ))}

          {markerLayouts.map(({ marker, startPx, widthPx: markerWidthPx }) => {
            const baseProps = {
              markerId: marker.id,
              startPx,
              widthPx: markerWidthPx,
              trackWidthPx: widthPx,
              timeMs: marker.timeMs,
              isSelected: marker.isSelected,
              timelineRef,
              onCommit: onMarkerCommit,
              onPreviewChange: setDragPreview,
              onSelect: onSelectMarker,
              clampPreviewPosition,
              getPreviewAnchor,
            };

            if (marker.kind === "auto") {
              return <TimelineAutoMarker key={marker.id} {...baseProps} autoPoolTag={marker.autoPoolTag} />;
            }

            if (marker.kind === "static") {
              return <TimelineStaticMarker key={marker.id} {...baseProps} staticAdId={marker.staticAdId} adById={adById} />;
            }

            return <TimelineABMarker key={marker.id} {...baseProps} abAdIds={marker.abAdIds} adById={adById} />;
          })}
        </div>
      </div>

      <TimelinePlayhead
        playheadPx={playheadPx}
        onPointerDown={(event) => {
          (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
          draggingPlayheadRef.current = true;
          updatePlayheadFromClientX(event.clientX);
        }}
        onPointerMove={(event) => {
          if (!draggingPlayheadRef.current) return;
          updatePlayheadFromClientX(event.clientX);
        }}
        onPointerUp={() => {
          draggingPlayheadRef.current = false;
        }}
        onPointerCancel={() => {
          draggingPlayheadRef.current = false;
        }}
        onLostPointerCapture={() => {
          draggingPlayheadRef.current = false;
        }}
      />
    </div>
  );
}
