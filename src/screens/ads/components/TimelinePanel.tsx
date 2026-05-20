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
const TIMELINE_DRAFT_POSITION_EPSILON = 0.01;

const cloneRenderMarker = (marker: TimelineRenderMarker): TimelineRenderMarker =>
  marker.kind === "a_b"
    ? { ...marker, abAdIds: [...marker.abAdIds] }
    : { ...marker };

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
  direction: "left" | "right" | null,
  pixelsPerSecond: number,
  trackWidthPx: number,
) {
  const active = markers.find((marker) => marker.id === activeId);
  if (!active || !direction) {
    console.log("[timeline-snap] skipped", {
      activeId,
      rawStartPct,
      direction,
      reason: !active ? "missing-active-marker" : "missing-direction",
    });
    return null;
  }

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

  const overlappingLayouts = otherLayouts.filter(
    (layout) =>
      rawStartPx < layout.endPx + TIMELINE_DROP_SNAP_THRESHOLD_PX &&
      rawEndPx > layout.startPx - TIMELINE_DROP_SNAP_THRESHOLD_PX,
  );

  const candidate =
    direction === "right"
      ? overlappingLayouts
          .filter(
            (layout) =>
              rawCenterPx >=
              layout.startPx + layout.widthPx / 2 + TIMELINE_DROP_SNAP_THRESHOLD_PX,
          )
          .sort(
            (a, b) =>
              b.startPx + b.widthPx / 2 - (a.startPx + a.widthPx / 2),
          )[0]
      : overlappingLayouts
          .filter(
            (layout) =>
              rawCenterPx <=
              layout.startPx + layout.widthPx / 2 - TIMELINE_DROP_SNAP_THRESHOLD_PX,
          )
          .sort(
            (a, b) =>
              a.startPx + a.widthPx / 2 - (b.startPx + b.widthPx / 2),
          )[0];

  console.log("[timeline-snap] evaluate", {
    activeId,
    direction,
    rawStartPct,
    rawStartPx,
    rawEndPx,
    rawCenterPx,
    activeWidthPx,
    thresholdPx: TIMELINE_DROP_SNAP_THRESHOLD_PX,
    overlappingLayouts: overlappingLayouts.map((layout) => ({
      id: layout.id,
      startPx: layout.startPx,
      endPx: layout.endPx,
      centerPx: layout.startPx + layout.widthPx / 2,
    })),
    candidate: candidate
      ? {
          id: candidate.id,
          startPx: candidate.startPx,
          endPx: candidate.endPx,
          centerPx: candidate.startPx + candidate.widthPx / 2,
        }
      : null,
  });

  if (!candidate) return null;

  if (direction === "left") {
    const commitStartPx = Math.max(
      0,
      candidate.startPx - TIMELINE_SEQUENCE_GAP_PX - activeWidthPx,
    );
    const anchor = {
      markerId: candidate.id,
      side: "before" as const,
      blockBoundaryPx: candidate.startPx,
      blockBoundaryPct: clampPct((candidate.startPx / trackWidthPx) * 100),
      commitStartPx,
      commitStartPct: clampPct((commitStartPx / trackWidthPx) * 100),
    };
    console.log("[timeline-snap] accept", {
      activeId,
      direction,
      anchor,
    });
    return anchor;
  }

  const commitStartPx = Math.min(
    Math.max(0, trackWidthPx - activeWidthPx),
    candidate.endPx + TIMELINE_SEQUENCE_GAP_PX,
  );
  const anchor = {
    markerId: candidate.id,
    side: "after" as const,
    blockBoundaryPx: candidate.endPx,
    blockBoundaryPct: clampPct((candidate.endPx / trackWidthPx) * 100),
    commitStartPx,
    commitStartPct: clampPct((commitStartPx / trackWidthPx) * 100),
  };
  console.log("[timeline-snap] accept", {
    activeId,
    direction,
    anchor,
  });
  return anchor;
}

function resolveDroppedMarkerStarts(
  markers: TimelineRenderMarker[],
  preview: TimelineMarkerPreview,
  pixelsPerSecond: number,
  trackWidthPx: number,
) {
  const active = markers.find((marker) => marker.id === preview.markerId);
  if (!active) return [] as ResolvedMarkerStart[];

  const activeWidthPx = getMarkerWidthPx(active, pixelsPerSecond);
  const others = markers
    .filter((marker) => marker.id !== preview.markerId)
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

  const finalStartPx = Math.min(
    Math.max(preview.resolvedStartPx, 0),
    Math.max(0, trackWidthPx - activeWidthPx),
  );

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
  canUndo,
  canRedo,
  playheadAlignmentToken,
  playhead,
  onSeekToPct,
  onPlayheadScrubStart,
  onPlayheadScrubMove,
  onPlayheadScrubEnd,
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
  canUndo: boolean;
  canRedo: boolean;
  playheadAlignmentToken: number;
  playhead: number;
  onSeekToPct: (playhead: number) => void;
  onPlayheadScrubStart: (playhead: number) => void;
  onPlayheadScrubMove: (playhead: number) => void;
  onPlayheadScrubEnd: (playhead: number) => void;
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
  const playheadDragClientXRef = useRef<number | null>(null);
  const playheadDragPctRef = useRef<number | null>(null);
  const dragAutoScrollViewportPxRef = useRef<number | null>(null);
  const autoScrollRafRef = useRef<number | null>(null);
  const [draftPositions, setDraftPositions] = useState<Record<string, number>>(
    {},
  );
  const [interactionMarkers, setInteractionMarkers] =
    useState<TimelineRenderMarker[] | null>(null);
  const [dragSessionStore] = useState(() =>
    createTransientStore<TimelineMarkerPreview | null>(null),
  );
  const [dragViewportPreviewStore] = useState(() =>
    createTransientStore<TimelineDragViewportPreview | null>(null),
  );
  const [rulerDecorationPreviewStore] = useState(() =>
    createTransientStore<TimelineRulerDecoration | null>(null),
  );
  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewportWidth, setViewportWidth] = useState(0);

  const layoutMarkers = interactionMarkers ?? renderedMarkers;
  const visibleMarkers = useMemo(
    () =>
      layoutMarkers
        .map((marker) => ({
          ...marker,
          startPct: draftPositions[marker.id] ?? marker.startPct,
        }))
        .sort((a, b) => a.startPct - b.startPct),
    [draftPositions, layoutMarkers],
  );

  useEffect(() => {
    setDraftPositions((previous) => {
      const draftMarkerIds = Object.keys(previous);
      if (draftMarkerIds.length === 0) {
        return previous;
      }

      if (isMarkerInteractingRef.current) {
        console.log("[timeline-panel] preserve-draft-positions", {
          reason: "marker-interaction-active",
          draftMarkerIds,
        });
        return previous;
      }

      const renderedMarkerStartById = new Map(
        renderedMarkers.map((marker) => [marker.id, marker.startPct]),
      );
      const liveMatchesDraft = draftMarkerIds.every((markerId) => {
        const draftStartPct = previous[markerId];
        const liveStartPct = renderedMarkerStartById.get(markerId);
        return (
          typeof liveStartPct === "number" &&
          Math.abs(liveStartPct - draftStartPct) <=
            TIMELINE_DRAFT_POSITION_EPSILON
        );
      });

      if (!liveMatchesDraft) {
        console.log("[timeline-panel] preserve-draft-positions", {
          reason: "live-markers-not-yet-matched",
          draftPositions: previous,
          renderedMarkers: renderedMarkers
            .filter((marker) => previous[marker.id] !== undefined)
            .map((marker) => ({
              id: marker.id,
              startPct: marker.startPct,
            })),
        });
        return previous;
      }

      console.log("[timeline-panel] reset-draft-positions", {
        draftMarkerIds,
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

  const getPreviewAnchor = (
    id: string,
    rawStartPct: number,
    direction: "left" | "right" | null,
  ) =>
    findPreviewAnchor(
      visibleMarkers,
      id,
      rawStartPct,
      direction,
      pixelsPerSecond,
      trackWidthPx,
    );

  const getPlayheadDragTargetFromClientX = useCallback(
    (clientX: number) => {
      const rect = timelineRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) {
        return null;
      }

      const pct = clampPct(((clientX - rect.left) / rect.width) * 100);
      return {
        clientX,
        pct,
        targetPx: TIMELINE_TRACK_CONTENT_INSET_PX + (pct / 100) * trackWidthPx,
      };
    },
    [trackWidthPx],
  );

  const seekFromTimelineClientX = useCallback(
    (clientX: number, rect: DOMRect) => {
      const nextPx = clampPct(
        ((clientX - rect.left - TIMELINE_TRACK_CONTENT_INSET_PX) / trackWidthPx) *
          100,
      );
      onSeekToPct(nextPx);
    },
    [onSeekToPct, trackWidthPx],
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
      const dragPointerViewportPx = dragAutoScrollViewportPxRef.current;
      const playheadTargetPx = playheadAutoScrollTargetRef.current;

      if (
        !viewport ||
        viewportWidth <= 0 ||
        (dragPointerViewportPx === null && playheadTargetPx === null)
      ) {
        stopAutoScroll();
        return;
      }

      const leftEdge = viewport.scrollLeft;
      const rightEdge = viewport.scrollLeft + viewportWidth;
      const threshold = viewportWidth * TIMELINE_AUTOSCROLL_TRIGGER_RATIO;
      const maxScrollLeft = Math.max(0, shellWidthPx - viewportWidth);
      let nextLeft = leftEdge;

      if (dragPointerViewportPx !== null) {
        if (dragPointerViewportPx < threshold) {
          const penetration = threshold - dragPointerViewportPx;
          const intensity = Math.min(1, penetration / Math.max(1, threshold));
          const step =
            TIMELINE_AUTOSCROLL_MIN_STEP_PX +
            intensity *
              (TIMELINE_AUTOSCROLL_MAX_STEP_PX - TIMELINE_AUTOSCROLL_MIN_STEP_PX);
          nextLeft = Math.max(0, leftEdge - step);
          console.log("[timeline-autoscroll] drag-left", {
            dragPointerViewportPx,
            threshold,
            penetration,
            intensity,
            leftEdge,
            nextLeft,
          });
        } else if (dragPointerViewportPx > viewportWidth - threshold) {
          const penetration = dragPointerViewportPx - (viewportWidth - threshold);
          const intensity = Math.min(1, penetration / Math.max(1, threshold));
          const step =
            TIMELINE_AUTOSCROLL_MIN_STEP_PX +
            intensity *
              (TIMELINE_AUTOSCROLL_MAX_STEP_PX - TIMELINE_AUTOSCROLL_MIN_STEP_PX);
          nextLeft = Math.min(maxScrollLeft, leftEdge + step);
          console.log("[timeline-autoscroll] drag-right", {
            dragPointerViewportPx,
            threshold,
            penetration,
            intensity,
            leftEdge,
            nextLeft,
          });
        } else {
          stopAutoScroll();
          return;
        }
      } else if (playheadTargetPx === null) {
        stopAutoScroll();
        return;
      } else if (playheadTargetPx < leftEdge + threshold) {
        const penetration = leftEdge + threshold - playheadTargetPx;
        const intensity = Math.min(1, penetration / Math.max(1, threshold));
        const step =
          TIMELINE_AUTOSCROLL_MIN_STEP_PX +
          intensity *
            (TIMELINE_AUTOSCROLL_MAX_STEP_PX - TIMELINE_AUTOSCROLL_MIN_STEP_PX);
        nextLeft = Math.max(0, leftEdge - step);
      } else if (playheadTargetPx > rightEdge - threshold) {
        const penetration = playheadTargetPx - (rightEdge - threshold);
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

      if (playheadTargetPx !== null && playheadDragClientXRef.current !== null) {
        const dragTarget = getPlayheadDragTargetFromClientX(
          playheadDragClientXRef.current,
        );

        if (dragTarget) {
          playheadAutoScrollTargetRef.current = dragTarget.targetPx;
          playheadDragPctRef.current = dragTarget.pct;
          onPlayheadScrubMove(dragTarget.pct);
        }
      }

      autoScrollRafRef.current = requestAnimationFrame(stepAutoScroll);
    },
    [
      getPlayheadDragTargetFromClientX,
      onPlayheadScrubMove,
      shellWidthPx,
      stopAutoScroll,
      viewportWidth,
    ],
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
    ({ clientX, pct, targetPx }: { clientX: number; pct: number; targetPx: number }) => {
      isPlayheadDraggingRef.current = true;
      playheadDragClientXRef.current = clientX;
      playheadDragPctRef.current = pct;
      playheadAutoScrollTargetRef.current = targetPx;
      onPlayheadScrubStart(pct);
      ensureAutoScroll();
    },
    [ensureAutoScroll, onPlayheadScrubStart],
  );

  const handlePlayheadDragMove = useCallback(
    ({ clientX, pct, targetPx }: { clientX: number; pct: number; targetPx: number }) => {
      playheadDragClientXRef.current = clientX;
      playheadDragPctRef.current = pct;
      playheadAutoScrollTargetRef.current = targetPx;
      onPlayheadScrubMove(pct);
      ensureAutoScroll();
    },
    [ensureAutoScroll, onPlayheadScrubMove],
  );

  const handlePlayheadDragEnd = useCallback(() => {
    isPlayheadDraggingRef.current = false;
    playheadDragClientXRef.current = null;
    playheadAutoScrollTargetRef.current = null;
    if (playheadDragPctRef.current !== null) {
      onPlayheadScrubEnd(playheadDragPctRef.current);
    }
    playheadDragPctRef.current = null;
    if (dragAutoScrollViewportPxRef.current === null) {
      stopAutoScroll();
    }
  }, [onPlayheadScrubEnd, stopAutoScroll]);

  const handleMarkerInteractionStart = useCallback((markerId: string) => {
    isMarkerInteractingRef.current = true;
    setInteractionMarkers((current) =>
      current ?? visibleMarkers.map(cloneRenderMarker),
    );
    console.log("[timeline-panel] marker-interaction-start", {
      markerId,
      scrollLeft,
      viewportWidth,
    });
  }, [scrollLeft, viewportWidth, visibleMarkers]);

  const handleMarkerInteractionEnd = useCallback((markerId: string) => {
    isMarkerInteractingRef.current = false;
    setInteractionMarkers(null);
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
      dragAutoScrollViewportPxRef.current !== null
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
      dragAutoScrollViewportPxRef.current = preview?.pointerViewportPx ?? null;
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
        canUndo={canUndo}
        canRedo={canRedo}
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
              getViewportRect={() => viewportRef.current?.getBoundingClientRect() ?? null}
              dragSessionStore={dragSessionStore}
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
               onMarkerCommit={(preview) => {
                 const resolvedStarts = resolveDroppedMarkerStarts(
                   visibleMarkers,
                   preview,
                   pixelsPerSecond,
                   trackWidthPx,
                 );
                 console.log("[timeline-panel] marker-commit-resolved", {
                   markerId: preview.markerId,
                   rawStartPct: preview.rawStartPct,
                   resolvedStartPct: preview.resolvedStartPct,
                   anchorTrailLength: preview.anchorTrail.length,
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
