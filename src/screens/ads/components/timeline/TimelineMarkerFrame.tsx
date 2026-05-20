import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue } from "motion/react";
import type {
  BaseTimelineMarkerProps,
  TimelineMarkerPreview,
  TimelinePreviewAnchor,
} from "@/screens/ads/types";

type TimelineMarkerFrameProps = BaseTimelineMarkerProps & {
  children: ReactNode;
};

const TIMELINE_MARKER_DRAG_THRESHOLD_PX = 4;

// Marker bodies differ per kind, but they all share the same drag/snap wrapper.
export function TimelineMarkerFrame({
  markerId,
  startPx,
  widthPx,
  trackWidthPx,
  isSelected,
  isDragged,
  timelineRef,
  getViewportRect,
  getScrollLeft,
  onCommit,
  onPreviewChange,
  onSelect,
  onInteractionStart,
  onInteractionEnd,
  clampPreviewPosition,
  getPreviewAnchor,
  children,
}: TimelineMarkerFrameProps) {
  const x = useMotionValue(0);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const pointerDownRef = useRef(false);
  const draggingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const startClientXRef = useRef(0);
  const startScrollLeftRef = useRef(0);
  const startPositionRef = useRef((startPx / trackWidthPx) * 100);
  const latestRawPctRef = useRef((startPx / trackWidthPx) * 100);
  const pendingClientXRef = useRef<number | null>(null);
  const lockedDirectionRef = useRef<"left" | "right" | null>(null);
  const anchorTrailRef = useRef<TimelinePreviewAnchor[]>([]);
  const latestAnchorTrailRef = useRef<TimelinePreviewAnchor[]>([]);
  const latestPointerViewportPxRef = useRef(0);
  const latestPointerDxRef = useRef(0);
  const blockedStartPctRef = useRef<number | null>(null);
  const startBodyViewportTopRef = useRef(0);
  const bodyHeightRef = useRef(0);

  const resetPreviewState = () => {
    lockedDirectionRef.current = null;
    anchorTrailRef.current = [];
    latestAnchorTrailRef.current = [];
    pendingClientXRef.current = null;
  };

  useEffect(() => {
    const startPct = (startPx / trackWidthPx) * 100;
    if (pointerDownRef.current) {
      blockedStartPctRef.current = startPct;
      console.log("[timeline-marker] prop-rebase-blocked", {
        markerId,
        incomingStartPx: startPx,
        incomingStartPct: startPct,
        currentStartPct: startPositionRef.current,
        currentRawPct: latestRawPctRef.current,
      });
      return;
    }

    latestRawPctRef.current = startPct;
    startPositionRef.current = startPct;
    blockedStartPctRef.current = null;
  }, [markerId, startPx, trackWidthPx]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const applyBlockedStartPct = () => {
    if (blockedStartPctRef.current === null) {
      return;
    }

    latestRawPctRef.current = blockedStartPctRef.current;
    startPositionRef.current = blockedStartPctRef.current;
    blockedStartPctRef.current = null;
  };

  const buildPreview = (
    rawStartPct: number,
    direction: "left" | "right" | null,
    anchorTrail: TimelinePreviewAnchor[],
    pointerViewportPx: number,
    pointerDx: number,
    trackViewportLeftPx: number,
  ): TimelineMarkerPreview => {
    const rawStartPx = (rawStartPct / 100) * trackWidthPx;
    const resolvedAnchor = anchorTrail.at(-1) ?? null;
    const resolvedStartPx = resolvedAnchor?.commitStartPx ?? rawStartPx;
    const resolvedStartPct = resolvedAnchor?.commitStartPct ?? rawStartPct;

    return {
      markerId,
      rawStartPct,
      rawStartPx,
      pointerViewportPx,
      // Keep the floating preview bounded to the track, even when the pointer
      // keeps moving past the left or right edges.
      bodyViewportLeftPx: trackViewportLeftPx + rawStartPx,
      bodyViewportTopPx: startBodyViewportTopRef.current,
      bodyHeightPx: bodyHeightRef.current,
      resolvedStartPct,
      resolvedStartPx,
      widthPx,
      endPx: rawStartPx + widthPx,
      direction,
      anchorTrail,
      resolvedAnchor,
    };
  };

  const flush = () => {
    const clientX = pendingClientXRef.current;
    pendingClientXRef.current = null;
    const currentRect =
      timelineRef.current?.getBoundingClientRect() ?? rectRef.current;
    if (clientX === null || !currentRect) return;
    rectRef.current = currentRect;

    const viewportRect = getViewportRect();
    const boundedClientX = viewportRect
      ? Math.min(Math.max(clientX, viewportRect.left), viewportRect.right)
      : clientX;

    const pointerDx = boundedClientX - startClientXRef.current;
    const currentScrollLeft = getScrollLeft();
    const scrollDx = currentScrollLeft - startScrollLeftRef.current;
    const effectiveDx = pointerDx + scrollDx;
    const pointerViewportPx = boundedClientX - currentRect.left - currentScrollLeft;
    latestPointerViewportPxRef.current = pointerViewportPx;
    latestPointerDxRef.current = pointerDx;

    if (!draggingRef.current && Math.abs(effectiveDx) < TIMELINE_MARKER_DRAG_THRESHOLD_PX) {
      return;
    }

    if (!draggingRef.current) {
      draggingRef.current = true;
      console.log("[timeline-marker] drag-activated", {
        markerId,
        rawClientX: clientX,
        boundedClientX,
        pointerDx,
        scrollDx,
        effectiveDx,
        thresholdPx: TIMELINE_MARKER_DRAG_THRESHOLD_PX,
      });
    }

    const desiredPct =
      startPositionRef.current + (effectiveDx / trackWidthPx) * 100;
    const boundedPct = clampPreviewPosition(markerId, desiredPct);
    const direction =
      boundedPct < latestRawPctRef.current
        ? "left"
        : boundedPct > latestRawPctRef.current
          ? "right"
          : null;
    const anchor = getPreviewAnchor(markerId, boundedPct, direction);

    if (anchorTrailRef.current.length && direction && direction !== lockedDirectionRef.current) {
      anchorTrailRef.current = [];
      lockedDirectionRef.current = null;
    }

    if (anchor && direction) {
      if (!lockedDirectionRef.current) {
        lockedDirectionRef.current = direction;
      }

      if (lockedDirectionRef.current === direction) {
        const lastAnchor = anchorTrailRef.current.at(-1);
        const isDuplicate =
          lastAnchor?.markerId === anchor.markerId && lastAnchor.side === anchor.side;
        const progressesForward = !lastAnchor
          ? true
          : direction === "right"
            ? anchor.commitStartPx > lastAnchor.commitStartPx
            : anchor.commitStartPx < lastAnchor.commitStartPx;

        if (!isDuplicate && progressesForward) {
          anchorTrailRef.current = [...anchorTrailRef.current, anchor];
        }
      }
    } else if (!anchor) {
      anchorTrailRef.current = [];
      lockedDirectionRef.current = null;
    }

    latestRawPctRef.current = boundedPct;
    latestAnchorTrailRef.current = [...anchorTrailRef.current];
    const previewDx =
      ((boundedPct - startPositionRef.current) / 100) * trackWidthPx;
    const preview = buildPreview(
      boundedPct,
      direction,
      latestAnchorTrailRef.current,
      pointerViewportPx,
      pointerDx,
      currentRect.left,
    );
    const resolvedPreviewDx = preview.resolvedStartPx - startPx;
    x.set(previewDx);
    console.log("[timeline-marker] preview-flush", {
      markerId,
      startClientX: startClientXRef.current,
      rawClientX: clientX,
      boundedClientX,
      startScrollLeft: startScrollLeftRef.current,
      currentScrollLeft,
      viewportLeftPx: viewportRect?.left ?? null,
      viewportRightPx: viewportRect?.right ?? null,
      pointerDx,
      scrollDx,
      effectiveDx,
      rectWidthPx: currentRect.width,
      trackWidthPx,
      rawStartPct: desiredPct,
      boundedPct,
      direction,
      pointerViewportPx,
      previewDx,
      resolvedPreviewDx,
      rawStartPx: preview.rawStartPx,
      resolvedStartPx: preview.resolvedStartPx,
      pointerVsRawPxDelta: previewDx - pointerDx,
      pointerVsResolvedPxDelta: resolvedPreviewDx - pointerDx,
      anchorTrailLength: latestAnchorTrailRef.current.length,
      resolvedAnchor: preview.resolvedAnchor,
    });
    onPreviewChange(preview);
  };

  const scheduleMove = (clientX: number) => {
    pendingClientXRef.current = clientX;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      flush();
    });
  };

  const finishDrag = () => {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;
    flush();

    if (!draggingRef.current) {
      console.log("[timeline-marker] commit-skipped", {
        markerId,
        reason: "drag-threshold-not-crossed",
      });
      onPreviewChange(null);
      resetPreviewState();
      onInteractionEnd(markerId);
      applyBlockedStartPct();
      return;
    }

    const startedPct = startPositionRef.current;
    const finalPct = latestRawPctRef.current;
    draggingRef.current = false;
    if (Math.abs(finalPct - startedPct) < 0.01) {
      console.log("[timeline-marker] commit-skipped", {
        markerId,
        reason: "position-unchanged",
        startedPct,
        finalPct,
      });
      onPreviewChange(null);
      resetPreviewState();
      onInteractionEnd(markerId);
      applyBlockedStartPct();
      requestAnimationFrame(() => x.set(0));
      return;
    }

    console.log("[timeline-marker] commit-fired", {
      markerId,
      startedPct,
      finalPct,
      finalPointerViewportPx: latestPointerViewportPxRef.current,
      anchorTrailLength: latestAnchorTrailRef.current.length,
    });
    onCommit(
      buildPreview(
        finalPct,
        null,
        latestAnchorTrailRef.current,
        latestPointerViewportPxRef.current,
        latestPointerDxRef.current,
        rectRef.current?.left ?? 0,
      ),
    );
    onPreviewChange(null);
    resetPreviewState();
    onInteractionEnd(markerId);
    applyBlockedStartPct();
    requestAnimationFrame(() => x.set(0));
  };

  return (
    <motion.div
      ref={frameRef}
      className="absolute inset-y-0 z-20"
      style={{
        left: `${startPx}px`,
        width: `${widthPx}px`,
        x,
        willChange: "transform",
      }}
      whileTap={{ scale: 1.02, zIndex: 30 }}
      animate={{ zIndex: isSelected ? 28 : 20 }}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onSelect(markerId);
        (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
        pointerDownRef.current = true;
        draggingRef.current = false;
        rectRef.current = timelineRef.current?.getBoundingClientRect() ?? null;
        const frameRect = frameRef.current?.getBoundingClientRect();
        startBodyViewportTopRef.current = frameRect?.top ?? 0;
        bodyHeightRef.current = frameRect?.height ?? 0;
        startClientXRef.current = e.clientX;
        startScrollLeftRef.current = getScrollLeft();
        startPositionRef.current = (startPx / trackWidthPx) * 100;
        latestRawPctRef.current = (startPx / trackWidthPx) * 100;
        resetPreviewState();
        x.set(0);
        onInteractionStart(markerId);
        console.log("[timeline-marker] pointerdown", {
          markerId,
          startClientX: e.clientX,
          startScrollLeft: startScrollLeftRef.current,
          startPct: startPositionRef.current,
        });
      }}
      onPointerMove={(e) => {
        if (!pointerDownRef.current) return;
        e.stopPropagation();
        scheduleMove(e.clientX);
      }}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
      onLostPointerCapture={finishDrag}
    >
      <div className={isDragged ? "h-full w-full opacity-0" : "h-full w-full"}>
        {children}
      </div>
    </motion.div>
  );
}
