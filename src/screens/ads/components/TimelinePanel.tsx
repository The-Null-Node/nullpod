import { useEffect, useMemo, useRef, useState } from "react";
import {
  TIMELINE_BASE_PIXELS_PER_SECOND,
  TIMELINE_DROP_SNAP_THRESHOLD_PX,
  TIMELINE_MIN_MARKER_WIDTH_PX,
  TIMELINE_MIN_TRACK_WIDTH_PX,
  TIMELINE_SEQUENCE_GAP_PX,
  TIMELINE_TRACK_CONTENT_INSET_PX,
  formatTime,
} from "../constants";
import type {
  TimelineAdMap,
  TimelinePreviewAnchor,
  TimelineRenderMarker,
} from "../types";
import {
  TimelineRuler,
  type TimelineRulerTick,
} from "./timeline/TimelineRuler";
import { TimelineScrollbar } from "./timeline/TimelineScrollbar";
import { TimelineToolbar } from "./timeline/TimelineToolbar";
import { TimelineTrack } from "./timeline/TimelineTrack";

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

function chooseMajorTickSeconds(durationSeconds: number, trackWidthPx: number) {
  const targetPx = 120;
  const targetSeconds = (targetPx / trackWidthPx) * durationSeconds;
  const candidates = [15, 30, 60, 120, 300, 600, 900, 1800];
  return (
    candidates.find((candidate) => candidate >= targetSeconds) ??
    candidates.at(-1) ??
    1800
  );
}

export function TimelinePanel({
  currentTime,
  zoom,
  timelineScale,
  durationMs,
  waveformSamples,
  waveformSamplesPerSecond,
  setZoom,
  undo,
  redo,
  playhead,
  setPlayhead,
  onSelectMarker,
  renderedMarkers,
  adById,
  onMarkerCommit,
}: {
  currentTime: string;
  zoom: number;
  timelineScale: number;
  durationMs: number;
  waveformSamples: number[];
  waveformSamplesPerSecond: number;
  setZoom: (value: number) => void;
  undo: () => void;
  redo: () => void;
  playhead: number;
  setPlayhead: (playhead: number) => void;
  onSelectMarker: (id: string) => void;
  renderedMarkers: TimelineRenderMarker[];
  adById: TimelineAdMap;
  onMarkerCommit: (updates: ResolvedMarkerStart[]) => void;
}) {
  const timelineRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const [draftPositions, setDraftPositions] = useState<Record<string, number>>(
    {},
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

  const barStride = Math.max(
    1,
    Math.round(waveformSamplesPerSecond / timelineScale),
  );
  const visibleSamples = (
    waveformSamples.length ? waveformSamples : [0.2]
  ).filter((_, index) => index % barStride === 0);

  const durationSeconds = Math.max(1, durationMs / 1000);
  const pixelsPerSecond = TIMELINE_BASE_PIXELS_PER_SECOND * timelineScale;
  const trackWidthPx = Math.max(
    TIMELINE_MIN_TRACK_WIDTH_PX,
    Math.round(durationSeconds * pixelsPerSecond),
  );
  const shellWidthPx = trackWidthPx + TIMELINE_TRACK_CONTENT_INSET_PX * 2;
  const majorTickSeconds = chooseMajorTickSeconds(
    durationSeconds,
    trackWidthPx,
  );
  const minorTickSeconds = Math.max(1, majorTickSeconds / 4);
  const tickCount = Math.floor(durationSeconds / minorTickSeconds);
  const ticks: TimelineRulerTick[] = Array.from(
    { length: tickCount + 1 },
    (_, index) => {
      const seconds = Math.min(durationSeconds, index * minorTickSeconds);
      const xPx = Math.min(
        shellWidthPx,
        TIMELINE_TRACK_CONTENT_INSET_PX + seconds * pixelsPerSecond,
      );
      const major = index % 4 === 0 || index === 0;
      return {
        xPx,
        label: formatTime(Math.round(seconds * 1000)),
        major,
        showLabel: major,
      };
    },
  );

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

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || viewportWidth <= 0) return;

    const playheadPx =
      TIMELINE_TRACK_CONTENT_INSET_PX + (playhead / 100) * trackWidthPx;
    const leftEdge = viewport.scrollLeft;
    const rightEdge = viewport.scrollLeft + viewportWidth;
    const threshold = viewportWidth * 0.2;

    if (playheadPx < leftEdge + threshold) {
      const nextLeft = Math.max(0, playheadPx - threshold);
      viewport.scrollTo({ left: nextLeft, behavior: "auto" });
      return;
    }

    if (playheadPx > rightEdge - threshold) {
      const nextLeft = Math.min(
        Math.max(0, shellWidthPx - viewportWidth),
        playheadPx - viewportWidth + threshold,
      );
      viewport.scrollTo({ left: nextLeft, behavior: "auto" });
    }
  }, [playhead, shellWidthPx, trackWidthPx, viewportWidth]);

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
              pixelsPerSecond={pixelsPerSecond}
              playheadPct={playhead}
              markers={visibleMarkers}
              samples={visibleSamples}
              adById={adById}
              setPlayhead={setPlayhead}
              onSelectMarker={onSelectMarker}
              clampPreviewPosition={clampPreviewPosition}
              getPreviewAnchor={getPreviewAnchor}
              onMarkerCommit={(id, rawStartPct, anchorTrail) => {
                const resolvedStarts = resolveDroppedMarkerStarts(
                  visibleMarkers,
                  id,
                  rawStartPct,
                  pixelsPerSecond,
                  trackWidthPx,
                  anchorTrail,
                );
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
            <TimelineRuler ticks={ticks} widthPx={shellWidthPx} />
          </div>
        </div>
        <TimelineScrollbar
          trackWidthPx={shellWidthPx}
          viewportWidth={viewportWidth}
          scrollLeft={scrollLeft}
        />
      </div>
    </div>
  );
}
