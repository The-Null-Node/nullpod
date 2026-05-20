import { useEffect, useMemo, useRef, useSyncExternalStore, type RefObject } from "react";
import { TIMELINE_MIN_MARKER_WIDTH_PX, TIMELINE_SEQUENCE_GAP_PX, TIMELINE_TRACK_CONTENT_INSET_PX } from "@/screens/ads/constants";
import type {
  TimelineAdMap,
  TimelineDragViewportPreview,
  TimelineMarkerPreview,
  TimelinePreviewAnchor,
  TimelineRenderMarker,
} from "@/screens/ads/types";
import { TimelineABMarker, TimelineABMarkerBody } from "./TimelineABMarker";
import { TimelineAutoMarker, TimelineAutoMarkerBody } from "./TimelineAutoMarker";
import { TimelinePinkSpan } from "./TimelinePinkSpan";
import { TimelinePlayhead } from "./TimelinePlayhead";
import type { TimelineRulerDecoration } from "./TimelineRuler";
import { TimelineStaticMarker, TimelineStaticMarkerBody } from "./TimelineStaticMarker";
import type { TransientStore } from "./createTransientStore";

type TimelineTrackProps = {
  timelineRef: RefObject<HTMLDivElement | null>;
  widthPx: number;
  durationMs: number;
  waveformDurationMs: number;
  pixelsPerSecond: number;
  playheadPct: number;
  markers: TimelineRenderMarker[];
  samples: number[];
  mapCompositionMsToSourceMs: (compositionTimeMs: number) => number;
  adById: TimelineAdMap;
  getViewportRect: () => DOMRect | null;
  dragSessionStore: TransientStore<TimelineMarkerPreview | null>;
  dragViewportPreviewStore: TransientStore<TimelineDragViewportPreview | null>;
  rulerDecorationPreviewStore: TransientStore<TimelineRulerDecoration | null>;
  onSelectMarker: (id: string) => void;
  clampPreviewPosition: (id: string, desiredPosition: number) => number;
  getPreviewAnchor: (
    id: string,
    rawStartPct: number,
    direction: "left" | "right" | null,
  ) => TimelinePreviewAnchor | null;
  onMarkerCommit: (preview: TimelineMarkerPreview) => void;
  onMarkerPreviewChange: (preview: TimelineMarkerPreview | null) => void;
  getScrollLeft: () => number;
  onMarkerInteractionStart: (markerId: string) => void;
  onMarkerInteractionEnd: (markerId: string) => void;
  onSeekPointerDown: (event: React.PointerEvent<HTMLDivElement>) => void;
  onSeekPointerMove: (event: React.PointerEvent<HTMLDivElement>) => void;
  onSeekPointerUp: () => void;
  onSeekPointerCancel: () => void;
  onSeekPointerCaptureLost: () => void;
  onPlayheadDragStart: (target: { clientX: number; pct: number; targetPx: number }) => void;
  onPlayheadDragMove: (target: { clientX: number; pct: number; targetPx: number }) => void;
  onPlayheadDragEnd: () => void;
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
  if (!samples.length) return [];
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
  waveformDurationMs,
  pixelsPerSecond,
  playheadPct,
  markers,
  samples,
  mapCompositionMsToSourceMs,
  adById,
  getViewportRect,
  dragSessionStore,
  dragViewportPreviewStore,
  rulerDecorationPreviewStore,
  onSelectMarker,
  clampPreviewPosition,
  getPreviewAnchor,
  onMarkerCommit,
  onMarkerPreviewChange,
  getScrollLeft,
  onMarkerInteractionStart,
  onMarkerInteractionEnd,
  onSeekPointerDown,
  onSeekPointerMove,
  onSeekPointerUp,
  onSeekPointerCancel,
  onSeekPointerCaptureLost,
  onPlayheadDragStart,
  onPlayheadDragMove,
  onPlayheadDragEnd,
}: TimelineTrackProps) {
  const shellWidthPx = widthPx + TIMELINE_TRACK_CONTENT_INSET_PX * 2;
  const playheadPx = TIMELINE_TRACK_CONTENT_INSET_PX + (playheadPct / 100) * widthPx;
  const markerLayouts = markers.map((marker) => ({
    marker,
    startPx: (marker.startPct / 100) * widthPx,
    widthPx: getMarkerWidthPx(marker, pixelsPerSecond),
    endPx: (marker.startPct / 100) * widthPx + getMarkerWidthPx(marker, pixelsPerSecond),
  }));
  const dragPreview = useSyncExternalStore(
    dragSessionStore.subscribe,
    dragSessionStore.getSnapshot,
    dragSessionStore.getSnapshot,
  );
  const decorationPreview = useMemo<TimelineRulerDecoration | null>(() => {
    if (!dragPreview) return null;

    const marker = markers.find((candidate) => candidate.id === dragPreview.markerId);
    if (!marker) return null;
    const centerPx =
      TIMELINE_TRACK_CONTENT_INSET_PX +
      dragPreview.rawStartPx +
      dragPreview.widthPx / 2;

    if (marker.kind === "auto") {
      return { markerId: marker.id, kind: "auto", centerPx };
    }

    if (marker.kind === "a_b") {
      return { markerId: marker.id, kind: "a_b", centerPx };
    }

    return null;
  }, [dragPreview, markers]);
  const dragViewportPreview = useMemo<TimelineDragViewportPreview | null>(() => {
    if (!dragPreview) return null;

    return {
      markerId: dragPreview.markerId,
      pointerViewportPx: dragPreview.pointerViewportPx,
    };
  }, [dragPreview]);
  const slotLayouts = markerLayouts.map((layout) => {
    if (!dragPreview || dragPreview.markerId !== layout.marker.id) return layout;

    console.log("[timeline-track] slot-preview", {
      markerId: dragPreview.markerId,
      rawStartPx: dragPreview.rawStartPx,
      resolvedStartPx: dragPreview.resolvedStartPx,
      pointerViewportPx: dragPreview.pointerViewportPx,
      widthPx: dragPreview.widthPx,
      resolvedAnchor: dragPreview.resolvedAnchor,
    });

    return {
      ...layout,
      startPx: dragPreview.resolvedStartPx,
      widthPx: 0,
      endPx: dragPreview.resolvedStartPx,
    };
  });
  const spans = buildPinkSpans(
    [...slotLayouts].sort((a, b) => a.startPx - b.startPx || a.endPx - b.endPx),
    widthPx,
    durationMs,
  );
  const draggedMarker = dragPreview
    ? markers.find((marker) => marker.id === dragPreview.markerId) ?? null
    : null;
  const draggingPlayheadRef = useRef(false);

  const updatePlayheadFromClientX = (clientX: number) => {
    const rect = timelineRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const pct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    return {
      clientX,
      pct,
      targetPx: TIMELINE_TRACK_CONTENT_INSET_PX + (pct / 100) * widthPx,
    };
  };

  useEffect(() => {
    rulerDecorationPreviewStore.set(decorationPreview);
    return () => rulerDecorationPreviewStore.set(null);
  }, [decorationPreview, rulerDecorationPreviewStore]);

  useEffect(() => {
    dragViewportPreviewStore.set(dragViewportPreview);
    return () => dragViewportPreviewStore.set(null);
  }, [dragViewportPreview, dragViewportPreviewStore]);

  return (
    <div
      className="relative h-[var(--ads-track-shell-h)] min-h-[var(--ads-track-shell-h)] overflow-visible"
      style={{ width: `${shellWidthPx}px` }}
    >
      <div
        className="absolute inset-x-0 bottom-0 h-[var(--ads-track-frame-h)] rounded-[8px] border-2 border-timeline-outline bg-zinc-900"
        onPointerDown={onSeekPointerDown}
        onPointerMove={onSeekPointerMove}
        onPointerUp={onSeekPointerUp}
        onPointerCancel={onSeekPointerCancel}
        onLostPointerCapture={onSeekPointerCaptureLost}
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
                mapCompositionMsToSourceMs(span.startMs),
                mapCompositionMsToSourceMs(span.endMs),
                waveformDurationMs,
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
              isDragged: dragPreview?.markerId === marker.id,
              timelineRef,
              getViewportRect,
              getScrollLeft,
              onCommit: onMarkerCommit,
              onPreviewChange: (preview: TimelineMarkerPreview | null) => {
                dragSessionStore.set(preview);
                onMarkerPreviewChange(preview);
              },
              onSelect: onSelectMarker,
              onInteractionStart: onMarkerInteractionStart,
              onInteractionEnd: onMarkerInteractionEnd,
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

      {dragPreview && draggedMarker ? (
        <div
          className="pointer-events-none fixed z-[70]"
          style={{
            left: `${dragPreview.bodyViewportLeftPx}px`,
            top: `${dragPreview.bodyViewportTopPx}px`,
            width: `${dragPreview.widthPx}px`,
            height: `${dragPreview.bodyHeightPx}px`,
          }}
        >
          {draggedMarker.kind === "auto" ? (
            <TimelineAutoMarkerBody isSelected={draggedMarker.isSelected} />
          ) : draggedMarker.kind === "static" ? (
            <TimelineStaticMarkerBody
              staticAdId={draggedMarker.staticAdId}
              adById={adById}
              isSelected={draggedMarker.isSelected}
            />
          ) : (
            <TimelineABMarkerBody isSelected={draggedMarker.isSelected} />
          )}
        </div>
      ) : null}

      <TimelinePlayhead
        playheadPx={playheadPx}
        onPointerDown={(event) => {
          (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
          draggingPlayheadRef.current = true;
          const target = updatePlayheadFromClientX(event.clientX);
          if (target !== null) {
            onPlayheadDragStart(target);
          }
        }}
        onPointerMove={(event) => {
          if (!draggingPlayheadRef.current) return;
          const target = updatePlayheadFromClientX(event.clientX);
          if (target !== null) {
            onPlayheadDragMove(target);
          }
        }}
        onPointerUp={() => {
          if (!draggingPlayheadRef.current) return;
          draggingPlayheadRef.current = false;
          onPlayheadDragEnd();
        }}
        onPointerCancel={() => {
          if (!draggingPlayheadRef.current) return;
          draggingPlayheadRef.current = false;
          onPlayheadDragEnd();
        }}
        onLostPointerCapture={() => {
          if (!draggingPlayheadRef.current) return;
          draggingPlayheadRef.current = false;
          onPlayheadDragEnd();
        }}
      />
    </div>
  );
}
