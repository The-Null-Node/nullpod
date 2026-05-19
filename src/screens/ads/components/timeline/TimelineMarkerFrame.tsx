import { useEffect, useRef, type ReactNode } from "react";
import { motion, useMotionValue } from "motion/react";
import {
  TIMELINE_MARKER_DRAG_THRESHOLD_PX,
  TIMELINE_TRACK_CONTENT_INSET_PX,
} from "@/screens/ads/constants";
import type {
  BaseTimelineMarkerProps,
  TimelineMarkerPreview,
  TimelinePreviewAnchor,
} from "@/screens/ads/types";

type TimelineMarkerFrameProps = BaseTimelineMarkerProps & {
  children: ReactNode;
};

// Marker bodies differ per kind, but they all share the same drag/snap wrapper.
export function TimelineMarkerFrame({
  markerId,
  startPx,
  widthPx,
  trackWidthPx,
  isSelected,
  timelineRef,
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
  const dragBaselineDxRef = useRef(0);

  const resetPreviewState = () => {
    lockedDirectionRef.current = null;
    anchorTrailRef.current = [];
    latestAnchorTrailRef.current = [];
    pendingClientXRef.current = null;
    dragBaselineDxRef.current = 0;
  };

  useEffect(() => {
    if (pointerDownRef.current || draggingRef.current) {
      return;
    }

    const startPct = (startPx / trackWidthPx) * 100;
    latestRawPctRef.current = startPct;
    startPositionRef.current = startPct;
  }, [startPx, trackWidthPx]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const buildPreview = (
    rawStartPct: number,
    autoscrollTargetPx: number,
    direction: "left" | "right" | null,
    anchorTrail: TimelinePreviewAnchor[],
  ): TimelineMarkerPreview => {
    const nextStartPx = (rawStartPct / 100) * trackWidthPx;
    return {
      markerId,
      rawStartPct,
      rawStartPx: nextStartPx,
      widthPx,
      endPx: nextStartPx + widthPx,
      autoscrollTargetPx,
      direction,
      anchorTrail,
    };
  };

  const flush = () => {
    const clientX = pendingClientXRef.current;
    pendingClientXRef.current = null;
    const currentRect =
      timelineRef.current?.getBoundingClientRect() ?? rectRef.current;
    if (clientX === null || !currentRect) return;
    rectRef.current = currentRect;

    const pointerDx = clientX - startClientXRef.current;
    const currentScrollLeft = getScrollLeft();
    const scrollDx = currentScrollLeft - startScrollLeftRef.current;
    const effectiveDx = pointerDx + scrollDx;

    if (!draggingRef.current && Math.abs(pointerDx) < TIMELINE_MARKER_DRAG_THRESHOLD_PX) {
      return;
    }

    if (!draggingRef.current) {
      draggingRef.current = true;
      dragBaselineDxRef.current =
        effectiveDx -
        Math.sign(effectiveDx || 1) * TIMELINE_MARKER_DRAG_THRESHOLD_PX;
      console.log("[timeline-marker] drag-activated", {
        markerId,
        pointerDx,
        scrollDx,
        effectiveDx,
        thresholdPx: TIMELINE_MARKER_DRAG_THRESHOLD_PX,
      });
    }

    const dragDx = effectiveDx - dragBaselineDxRef.current;

    const desiredPct =
      startPositionRef.current + (dragDx / trackWidthPx) * 100;
    const boundedPct = clampPreviewPosition(markerId, desiredPct);
    const autoscrollTargetPx =
      TIMELINE_TRACK_CONTENT_INSET_PX +
      Math.max(0, Math.min(trackWidthPx, clientX - currentRect.left));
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
    x.set(previewDx);
    console.log("[timeline-marker] preview-flush", {
      markerId,
      startClientX: startClientXRef.current,
      currentClientX: clientX,
      startScrollLeft: startScrollLeftRef.current,
      currentScrollLeft,
      pointerDx,
      scrollDx,
      effectiveDx,
      dragDx,
      rectWidthPx: currentRect.width,
      trackWidthPx,
      rawStartPct: desiredPct,
      boundedPct,
      direction,
      previewDx,
      autoscrollTargetPx,
      anchorTrailLength: latestAnchorTrailRef.current.length,
    });
    onPreviewChange(
      buildPreview(
        boundedPct,
        autoscrollTargetPx,
        direction,
        latestAnchorTrailRef.current,
      ),
    );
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
      requestAnimationFrame(() => x.set(0));
      return;
    }

    console.log("[timeline-marker] commit-fired", {
      markerId,
      startedPct,
      finalPct,
      anchorTrailLength: latestAnchorTrailRef.current.length,
    });
    onCommit(markerId, finalPct, latestAnchorTrailRef.current);
    onPreviewChange(null);
    resetPreviewState();
    onInteractionEnd(markerId);
    requestAnimationFrame(() => x.set(0));
  };

  return (
    <motion.div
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
      {children}
    </motion.div>
  );
}
