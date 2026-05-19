import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  TIMELINE_AUTOSCROLL_MAX_STEP_PX,
  TIMELINE_AUTOSCROLL_MIN_STEP_PX,
  TIMELINE_AUTOSCROLL_TRIGGER_RATIO,
  TIMELINE_BASE_PIXELS_PER_SECOND,
  TIMELINE_DROP_SNAP_THRESHOLD_PX,
  TIMELINE_MIN_MARKER_WIDTH_PX,
  TIMELINE_MIN_TRACK_WIDTH_PX,
  TIMELINE_RULER_MINOR_TICKS_AT_FULL_ZOOM,
  TIMELINE_RULER_MIN_MINOR_TICK_SPACING_PX,
  TIMELINE_SEQUENCE_GAP_PX,
  TIMELINE_TRACK_CONTENT_INSET_PX,
  formatTime,
} from "../constants";
import type {
  TimelineAdMap,
  TimelineDragViewportPreview,
  TimelineMarkerPreview,
  TimelinePreviewAnchor,
  TimelineRenderMarker,
} from "../types";
import {
  TimelineRuler,
  type TimelineRulerDecoration,
  type TimelineRulerSegment,
} from "./timeline/TimelineRuler";
import { TimelineScrollbar } from "./timeline/TimelineScrollbar";
import { TimelineToolbar } from "./timeline/TimelineToolbar";
import { TimelineTrack } from "./timeline/TimelineTrack";
import { createTransientStore } from "./timeline/createTransientStore";

const clampPct = (value: number) => Math.max(0, Math.min(100, value));

function getMarkerWidthPx(
  marker: TimelineRenderMarker,
  pixelsPerSecond: number,
) {
  const kind =
    marker.kind === "a_b" ? "A/B" : marker.kind === "auto" ? "Auto" : "Static";
  return Math.max(
    TIMELINE_MIN_MARKER_WIDTH_PX[kind],
    (marker.durationMs / 1000) * pixelsPerSecond,
  );
}

function clampPreviewStartPosition(
  markers: TimelineRenderMarker[],
  activeId: string,
  desiredPosition: number,
  pixelsPerSecond: number,
  trackWidthPx: number,
) {
  const active = markers.find((marker) => marker.id === activeId);
  if (!active) return clampPct(desiredPosition);
  const activeWidthPx = getMarkerWidthPx(active, pixelsPerSecond);
  const desiredStartPx = (desiredPosition / 100) * trackWidthPx;
  const clampedDesiredPx = Math.min(
    Math.max(desiredStartPx, 0),
    Math.max(0, trackWidthPx - activeWidthPx),
  );

  return clampPct((clampedDesiredPx / trackWidthPx) * 100);
}

type ResolvedMarkerStart = {
  id: string;
  startPct: number;
};

function findPreviewAnchor(
  markers: TimelineRenderMarker[],
  activeId: string,
  rawStartPct: number,
  pixelsPerSecond: number,
  trackWidthPx: number,
) {
  const active = markers.find((marker) => marker.id === activeId);
  if (!active) return null;

  const activeWidthPx = getMarkerWidthPx(active, pixelsPerSecond);
  const otherLayouts = markers
    .filter((marker) => marker.id !== activeId)
    .sort((a, b) => a.startPct - b.startPct)
    .map((marker) => {
      const widthPx = getMarkerWidthPx(marker, pixelsPerSecond);
      const startPx = (marker.startPct / 100) * trackWidthPx;
      return {
        id: marker.id,
        startPx,
        widthPx,
        endPx: startPx + widthPx,
      };
    });

  const rawStartPx = Math.min(
    Math.max((rawStartPct / 100) * trackWidthPx, 0),
    Math.max(0, trackWidthPx - activeWidthPx),
  );
  const rawEndPx = rawStartPx + activeWidthPx;
  const rawCenterPx = rawStartPx + activeWidthPx / 2;

  const candidate = otherLayouts
    .filter(
      (layout) =>
        rawStartPx < layout.endPx + TIMELINE_DROP_SNAP_THRESHOLD_PX &&
        rawEndPx > layout.startPx - TIMELINE_DROP_SNAP_THRESHOLD_PX,
    )
    .sort((a, b) => {
      const aDistance = Math.abs(rawCenterPx - (a.startPx + a.widthPx / 2));
      const bDistance = Math.abs(rawCenterPx - (b.startPx + b.widthPx / 2));
      return aDistance - bDistance;
    })[0];

  if (!candidate) return null;

  const candidateCenterPx = candidate.startPx + candidate.widthPx / 2;
  if (rawCenterPx < candidateCenterPx) {
    const commitStartPx = Math.max(
      0,
      candidate.startPx - TIMELINE_SEQUENCE_GAP_PX - activeWidthPx,
    );
    return {
      markerId: candidate.id,
      side: "before" as const,
      blockBoundaryPx: candidate.startPx,
      blockBoundaryPct: clampPct((candidate.startPx / trackWidthPx) * 100),
      commitStartPx,
      commitStartPct: clampPct((commitStartPx / trackWidthPx) * 100),
    };
  }

  const commitStartPx = Math.min(
    Math.max(0, trackWidthPx - activeWidthPx),
    candidate.endPx + TIMELINE_SEQUENCE_GAP_PX,
  );
  return {
    markerId: candidate.id,
    side: "after" as const,
    blockBoundaryPx: candidate.endPx,
    blockBoundaryPct: clampPct((candidate.endPx / trackWidthPx) * 100),
    commitStartPx,
    commitStartPct: clampPct((commitStartPx / trackWidthPx) * 100),
  };
}

function resolveDroppedMarkerStarts(
  markers: TimelineRenderMarker[],
  activeId: string,
  droppedStartPct: number,
  pixelsPerSecond: number,
  trackWidthPx: number,
  anchorTrail: TimelinePreviewAnchor[],
) {
  const active = markers.find((marker) => marker.id === activeId);
  if (!active) return [] as ResolvedMarkerStart[];

  const activeWidthPx = getMarkerWidthPx(active, pixelsPerSecond);
  const others = markers
    .filter((marker) => marker.id !== activeId)
    .sort((a, b) => a.startPct - b.startPct);

  const otherLayouts = others.map((marker) => {
    const widthPx = getMarkerWidthPx(marker, pixelsPerSecond);
    const startPx = (marker.startPct / 100) * trackWidthPx;
    return {
      id: marker.id,
      startPx,
      widthPx,
      endPx: startPx + widthPx,
    };
  });

  const boundedStartPx = Math.min(
    Math.max((droppedStartPct / 100) * trackWidthPx, 0),
    Math.max(0, trackWidthPx - activeWidthPx),
  );
  const resolvedAnchor = anchorTrail.at(-1) ?? null;

  const finalStartPx = resolvedAnchor?.commitStartPx ?? boundedStartPx;

  const cascaded = [
    ...otherLayouts,
    {
      id: active.id,
      startPx: finalStartPx,
      widthPx: activeWidthPx,
      endPx: finalStartPx + activeWidthPx,
    },
  ].sort((a, b) => a.startPx - b.startPx);

  for (let i = 1; i < cascaded.length; i += 1) {
    const previous = cascaded[i - 1];
    const current = cascaded[i];
    const minStart = previous.endPx + TIMELINE_SEQUENCE_GAP_PX;
    if (current.startPx < minStart) {
      current.startPx = minStart;
      current.endPx = current.startPx + current.widthPx;
    }
  }

  return cascaded.map((layout) => ({
    id: layout.id,
    startPct: clampPct((layout.startPx / trackWidthPx) * 100),
  }));
}

export function TimelinePanel({
  currentTime,
  zoom,
  timelineScale,
  durationMs,
  waveformDurationMs,
  waveformSamples,
  waveformSamplesPerSecond,
  waveformStatus,
  waveformStatusLabel,
  setZoom,
  undo,
  redo,
  playheadAlignmentToken,
  playhead,
  setPlayhead,
  mapCompositionMsToSourceMs,
  onSelectMarker,
  renderedMarkers,
  adById,
  onMarkerCommit,
  onMarkerPreviewChange,
}: {
  currentTime: string;
  zoom: number;
  timelineScale: number;
  durationMs: number;
  waveformDurationMs: number;
  waveformSamples: number[];
  waveformSamplesPerSecond: number;
  waveformStatus: "loading" | "ready" | "error" | "idle";
  waveformStatusLabel?: string | null;
  setZoom: (value: number) => void;
  undo: () => void;
  redo: () => void;
  playheadAlignmentToken: number;
  playhead: number;
  setPlayhead: (playhead: number) => void;
  mapCompositionMsToSourceMs: (compositionTimeMs: number) => number;
  onSelectMarker: (id: string) => void;
  renderedMarkers: TimelineRenderMarker[];
  adById: TimelineAdMap;
  onMarkerCommit: (updates: ResolvedMarkerStart[]) => void;
  onMarkerPreviewChange: (preview: TimelineMarkerPreview | null) => void;
}) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const timelineSeekRef = useRef(false);
  const isPlayheadDraggingRef = useRef(false);
  const isMarkerInteractingRef = useRef(false);
  const hasAlignedViewportRef = useRef(false);
  const lastAlignmentTokenRef = useRef<number | null>(null);
  const playheadAutoScrollTargetRef = useRef<number | null>(null);
  const dragAutoScrollTargetRef = useRef<number | null>(null);
  const autoScrollRafRef = useRef<number | null>(null);
  const [draftPositions, setDraftPositions] = useState<Record<string, number>>(
    {},
  );
  const [dragViewportPreviewStore] = useState(() =>
    createTransientStore<TimelineDragViewportPreview | null>(null),
  );
  const [rulerDecorationPreviewStore] = useState(() =>
    createTransientStore<TimelineRulerDecoration | null>(null),
  );
  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);

  const visibleMarkers = useMemo(
    () =>
      renderedMarkers
        .map((marker) => ({
          ...marker,
          startPct: draftPositions[marker.id] ?? marker.startPct,
        }))
        .sort((a, b) => a.startPct - b.startPct),
    [draftPositions, renderedMarkers],
  );

  useEffect(() => {
    setDraftPositions((previous) => {
      if (Object.keys(previous).length === 0) {
        return previous;
      }

      console.log("[timeline-panel] reset-draft-positions", {
        draftMarkerIds: Object.keys(previous),
        renderedMarkerIds: renderedMarkers.map((marker) => marker.id),
      });
      return {};
    });
  }, [renderedMarkers]);

  const barStride = Math.max(
    1,
    Math.round(waveformSamplesPerSecond / timelineScale),
  );
  const visibleSamples = (waveformSamples.length ? waveformSamples : []).filter(
    (_, index) => index % barStride === 0,
  );

  const durationSeconds = Math.max(1, durationMs / 1000);
  const pixelsPerSecond = TIMELINE_BASE_PIXELS_PER_SECOND * timelineScale;
  const trackWidthPx = Math.max(
    TIMELINE_MIN_TRACK_WIDTH_PX,
    Math.round(durationSeconds * pixelsPerSecond),
  );
  const shellWidthPx = trackWidthPx + TIMELINE_TRACK_CONTENT_INSET_PX * 2;
  const minuteCount = Math.max(1, Math.ceil(durationSeconds / 60));
  const targetMinorTickCount = Math.max(
    1,
    Math.round((zoom / 100) * TIMELINE_RULER_MINOR_TICKS_AT_FULL_ZOOM),
  );
  const minuteSegments: TimelineRulerSegment[] = Array.from(
    { length: minuteCount },
    (_, index) => {
      const startSeconds = index * 60;
      const endSeconds = Math.min(durationSeconds, startSeconds + 60);
      const segmentWidthPx = Math.max(
        1,
        (endSeconds - startSeconds) * pixelsPerSecond,
      );
      return {
        startPx:
          TIMELINE_TRACK_CONTENT_INSET_PX + startSeconds * pixelsPerSecond,
        widthPx: segmentWidthPx,
        label: formatTime(startSeconds * 1000),
        minorTickCount: Math.max(
          1,
          Math.min(
            targetMinorTickCount,
            Math.max(
              1,
              Math.floor(
                segmentWidthPx / TIMELINE_RULER_MIN_MINOR_TICK_SPACING_PX,
              ) - 1,
            ),
          ),
        ),
      };
    },
  );
  const rulerDecorations: TimelineRulerDecoration[] = visibleMarkers.reduce<
    TimelineRulerDecoration[]
  >((acc, marker) => {
    const width = getMarkerWidthPx(marker, pixelsPerSecond);
    const centerPx =
      TIMELINE_TRACK_CONTENT_INSET_PX +
      (marker.startPct / 100) * trackWidthPx +
      width / 2;

    if (marker.kind === "auto") {
      acc.push({ markerId: marker.id, kind: "auto", centerPx });
      return acc;
    }

    if (marker.kind === "a_b") {
      acc.push({ markerId: marker.id, kind: "a_b", centerPx });
      return acc;
    }

    return acc;
  }, []);

  const clampPreviewPosition = (id: string, desiredPosition: number) =>
    clampPreviewStartPosition(
      visibleMarkers,
      id,
      desiredPosition,
      pixelsPerSecond,
      trackWidthPx,
    );

  const getPreviewAnchor = (id: string, rawStartPct: number) =>
    findPreviewAnchor(
      visibleMarkers,
      id,
      rawStartPct,
      pixelsPerSecond,
      trackWidthPx,
    );

  const seekFromTimelineClientX = useCallback(
    (clientX: number, rect: DOMRect) => {
      const nextPx = clampPct(
        ((clientX - rect.left - TIMELINE_TRACK_CONTENT_INSET_PX) / trackWidthPx) *
          100,
      );
      setPlayhead(nextPx);
    },
    [setPlayhead, trackWidthPx],
  );

  const startTimelineSeek = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
      timelineSeekRef.current = true;
      seekFromTimelineClientX(
        event.clientX,
        event.currentTarget.getBoundingClientRect(),
      );
    },
    [seekFromTimelineClientX],
  );

  const moveTimelineSeek = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      if (!timelineSeekRef.current) return;
      seekFromTimelineClientX(
        event.clientX,
        event.currentTarget.getBoundingClientRect(),
      );
    },
    [seekFromTimelineClientX],
  );

  const stopTimelineSeek = useCallback(() => {
    timelineSeekRef.current = false;
  }, []);

  const setViewportScrollLeft = useCallback(
    (nextScrollLeft: number) => {
      const viewport = viewportRef.current;
      if (!viewport) return;

       const maxScrollLeft = Math.max(0, shellWidthPx - viewportWidth);
       const boundedLeft = Math.min(Math.max(nextScrollLeft, 0), maxScrollLeft);

      viewport.scrollTo({ left: boundedLeft, behavior: "auto" });
      setScrollLeft(boundedLeft);
    },
    [shellWidthPx, viewportWidth],
  );

  const stopAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) {
      cancelAnimationFrame(autoScrollRafRef.current);
      autoScrollRafRef.current = null;
    }
  }, []);

  const stepAutoScroll = useCallback(
    function stepAutoScroll() {
      const viewport = viewportRef.current;
      const targetPx =
        dragAutoScrollTargetRef.current ?? playheadAutoScrollTargetRef.current;

      if (!viewport || viewportWidth <= 0 || targetPx === null) {
        stopAutoScroll();
        return;
      }

      const leftEdge = viewport.scrollLeft;
      const rightEdge = viewport.scrollLeft + viewportWidth;
      const threshold = viewportWidth * TIMELINE_AUTOSCROLL_TRIGGER_RATIO;
      const maxScrollLeft = Math.max(0, shellWidthPx - viewportWidth);
      let nextLeft = leftEdge;

      if (targetPx < leftEdge + threshold) {
        const penetration = leftEdge + threshold - targetPx;
        const intensity = Math.min(1, penetration / Math.max(1, threshold));
        const step =
          TIMELINE_AUTOSCROLL_MIN_STEP_PX +
          intensity *
            (TIMELINE_AUTOSCROLL_MAX_STEP_PX - TIMELINE_AUTOSCROLL_MIN_STEP_PX);
        nextLeft = Math.max(0, leftEdge - step);
      } else if (targetPx > rightEdge - threshold) {
        const penetration = targetPx - (rightEdge - threshold);
        const intensity = Math.min(1, penetration / Math.max(1, threshold));
        const step =
          TIMELINE_AUTOSCROLL_MIN_STEP_PX +
          intensity *
            (TIMELINE_AUTOSCROLL_MAX_STEP_PX - TIMELINE_AUTOSCROLL_MIN_STEP_PX);
        nextLeft = Math.min(maxScrollLeft, leftEdge + step);
      } else {
        stopAutoScroll();
        return;
      }

      if (nextLeft === leftEdge) {
        stopAutoScroll();
        return;
      }

      viewport.scrollTo({ left: nextLeft, behavior: "auto" });
      autoScrollRafRef.current = requestAnimationFrame(stepAutoScroll);
    },
    [shellWidthPx, stopAutoScroll, viewportWidth],
  );

  const ensureAutoScroll = useCallback(() => {
    if (autoScrollRafRef.current !== null) return;
    autoScrollRafRef.current = requestAnimationFrame(stepAutoScroll);
  }, [stepAutoScroll]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setViewportWidth(entry.contentRect.width);
    });

    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => stopAutoScroll, [stopAutoScroll]);

  const handlePlayheadDragStart = useCallback(
    (targetPx: number) => {
      isPlayheadDraggingRef.current = true;
      playheadAutoScrollTargetRef.current = targetPx;
      ensureAutoScroll();
    },
    [ensureAutoScroll],
  );

  const handlePlayheadDragMove = useCallback(
    (targetPx: number) => {
      playheadAutoScrollTargetRef.current = targetPx;
      ensureAutoScroll();
    },
    [ensureAutoScroll],
  );

  const handlePlayheadDragEnd = useCallback(() => {
    isPlayheadDraggingRef.current = false;
    playheadAutoScrollTargetRef.current = null;
    if (dragAutoScrollTargetRef.current === null) {
      stopAutoScroll();
    }
  }, [stopAutoScroll]);

  const handleMarkerInteractionStart = useCallback((markerId: string) => {
    isMarkerInteractingRef.current = true;
    console.log("[timeline-panel] marker-interaction-start", {
      markerId,
      scrollLeft,
      viewportWidth,
    });
  }, [scrollLeft, viewportWidth]);

  const handleMarkerInteractionEnd = useCallback((markerId: string) => {
    isMarkerInteractingRef.current = false;
    console.log("[timeline-panel] marker-interaction-end", {
      markerId,
      scrollLeft,
      viewportWidth,
    });
  }, [scrollLeft, viewportWidth]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || viewportWidth <= 0) {
      return;
    }
    if (
      isPlayheadDraggingRef.current ||
      isMarkerInteractingRef.current ||
      dragAutoScrollTargetRef.current !== null
    ) {
      return;
    }

    const shouldAlign =
      !hasAlignedViewportRef.current ||
      lastAlignmentTokenRef.current !== playheadAlignmentToken;
    if (!shouldAlign) {
      return;
    }

    const targetPx = TIMELINE_TRACK_CONTENT_INSET_PX + (playhead / 100) * trackWidthPx;
    const marginPx = viewportWidth * TIMELINE_AUTOSCROLL_TRIGGER_RATIO;
    const leftVisible = viewport.scrollLeft + marginPx;
    const rightVisible = viewport.scrollLeft + viewportWidth - marginPx;
    let nextLeft = viewport.scrollLeft;

    if (targetPx < leftVisible) {
      nextLeft = targetPx - marginPx;
    } else if (targetPx > rightVisible) {
      nextLeft = targetPx - viewportWidth + marginPx;
    }

    hasAlignedViewportRef.current = true;
    lastAlignmentTokenRef.current = playheadAlignmentToken;
    if (Math.abs(nextLeft - viewport.scrollLeft) > 0.5) {
      console.log("[timeline-panel] passive-align", {
        playhead,
        playheadAlignmentToken,
        scrollLeft: viewport.scrollLeft,
        nextLeft,
        targetPx,
      });
      setViewportScrollLeft(nextLeft);
    }
  }, [playhead, playheadAlignmentToken, setViewportScrollLeft, trackWidthPx, viewportWidth]);

  useEffect(() => {
    return dragViewportPreviewStore.subscribe(() => {
      const preview = dragViewportPreviewStore.getSnapshot();
      dragAutoScrollTargetRef.current = preview?.rawCenterPx ?? null;
      if (preview) {
        ensureAutoScroll();
        return;
      }

      if (isPlayheadDraggingRef.current && playheadAutoScrollTargetRef.current !== null) {
        ensureAutoScroll();
      } else {
        stopAutoScroll();
      }
    });
  }, [dragViewportPreviewStore, ensureAutoScroll, stopAutoScroll]);

  return (
    <div className="mt-[var(--ads-gap-y)] flex min-h-[var(--ads-timeline-min-h)] flex-col rounded-2xl border border-border bg-panel p-[var(--ads-panel-p)] shadow-soft">
      {/* Keep the timeline shell flat here and push node-specific anatomy into */}
      {/* dedicated components so each marker can mirror its own Figma subtree. */}
      <TimelineToolbar
        currentTime={currentTime}
        zoom={zoom}
        setZoom={setZoom}
        undo={undo}
        redo={redo}
      />

      <div className="flex min-w-0 min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-visible">
        {waveformStatus !== "ready" && waveformStatusLabel && (
          <div className="mb-3 flex items-center justify-end text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
            {waveformStatusLabel}
          </div>
        )}
        <div
          ref={viewportRef}
          className="ads-scrollbar-hidden min-h-0 flex-1 overflow-x-auto overflow-y-visible"
          onScroll={(event) => setScrollLeft(event.currentTarget.scrollLeft)}
        >
          <div
            className="flex min-h-full flex-col"
            style={{ width: `${shellWidthPx}px` }}
          >
            <TimelineTrack
              timelineRef={timelineRef}
              widthPx={trackWidthPx}
              durationMs={durationMs}
              waveformDurationMs={waveformDurationMs}
              pixelsPerSecond={pixelsPerSecond}
              playheadPct={playhead}
              markers={visibleMarkers}
              samples={visibleSamples}
              mapCompositionMsToSourceMs={mapCompositionMsToSourceMs}
              adById={adById}
              setPlayhead={setPlayhead}
              dragViewportPreviewStore={dragViewportPreviewStore}
              rulerDecorationPreviewStore={rulerDecorationPreviewStore}
              onSelectMarker={onSelectMarker}
              getScrollLeft={() => viewportRef.current?.scrollLeft ?? scrollLeft}
              onMarkerInteractionStart={handleMarkerInteractionStart}
              onMarkerInteractionEnd={handleMarkerInteractionEnd}
              clampPreviewPosition={clampPreviewPosition}
              getPreviewAnchor={getPreviewAnchor}
              onMarkerPreviewChange={onMarkerPreviewChange}
              onSeekPointerDown={startTimelineSeek}
              onSeekPointerMove={moveTimelineSeek}
              onSeekPointerUp={stopTimelineSeek}
              onSeekPointerCancel={stopTimelineSeek}
              onSeekPointerCaptureLost={stopTimelineSeek}
              onPlayheadDragStart={handlePlayheadDragStart}
              onPlayheadDragMove={handlePlayheadDragMove}
              onPlayheadDragEnd={handlePlayheadDragEnd}
              onMarkerCommit={(id, rawStartPct, anchorTrail) => {
                const resolvedStarts = resolveDroppedMarkerStarts(
                  visibleMarkers,
                  id,
                  rawStartPct,
                  pixelsPerSecond,
                  trackWidthPx,
                  anchorTrail,
                );
                console.log("[timeline-panel] marker-commit-resolved", {
                  markerId: id,
                  rawStartPct,
                  anchorTrailLength: anchorTrail.length,
                  resolvedStarts,
                  renderedMarkers: visibleMarkers.map((marker) => ({
                    id: marker.id,
                    startPct: marker.startPct,
                    widthPx: getMarkerWidthPx(marker, pixelsPerSecond),
                  })),
                  draftPositions,
                });
                setDraftPositions((previous) => {
                  const next = { ...previous };
                  resolvedStarts.forEach((update) => {
                    next[update.id] = update.startPct;
                  });
                  return next;
                });
                onMarkerCommit(resolvedStarts);
              }}
            />
            <TimelineRuler
              segments={minuteSegments}
              decorations={rulerDecorations}
              decorationPreviewStore={rulerDecorationPreviewStore}
              widthPx={shellWidthPx}
              onSeekPointerDown={startTimelineSeek}
              onSeekPointerMove={moveTimelineSeek}
              onSeekPointerUp={stopTimelineSeek}
              onSeekPointerCancel={stopTimelineSeek}
              onSeekPointerCaptureLost={stopTimelineSeek}
            />
          </div>
        </div>
        <TimelineScrollbar
          trackWidthPx={shellWidthPx}
          viewportWidth={viewportWidth}
          scrollLeft={scrollLeft}
          onScrollLeftChange={setViewportScrollLeft}
        />
      </div>
    </div>
  );
}
