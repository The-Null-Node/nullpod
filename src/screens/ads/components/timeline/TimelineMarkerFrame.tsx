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

// Marker bodies differ per kind, but they all share the same drag/snap wrapper.
export function TimelineMarkerFrame({
  markerId,
  startPx,
  widthPx,
  trackWidthPx,
  isSelected,
  timelineRef,
  onCommit,
  onPreviewChange,
  onSelect,
  clampPreviewPosition,
  getPreviewAnchor,
  children,
}: TimelineMarkerFrameProps) {
  const x = useMotionValue(0);
  const draggingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const rectRef = useRef<DOMRect | null>(null);
  const startClientXRef = useRef(0);
  const startPositionRef = useRef((startPx / trackWidthPx) * 100);
  const latestRawPctRef = useRef((startPx / trackWidthPx) * 100);
  const pendingClientXRef = useRef<number | null>(null);
  const lockedDirectionRef = useRef<"left" | "right" | null>(null);
  const anchorTrailRef = useRef<TimelinePreviewAnchor[]>([]);
  const latestAnchorTrailRef = useRef<TimelinePreviewAnchor[]>([]);

  useEffect(() => {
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
      direction,
      anchorTrail,
    };
  };

  const flush = () => {
    const clientX = pendingClientXRef.current;
    pendingClientXRef.current = null;
    if (clientX === null || !rectRef.current) return;

    const dx = clientX - startClientXRef.current;
    const desiredPct = startPositionRef.current + (dx / rectRef.current.width) * 100;
    const boundedPct = clampPreviewPosition(markerId, desiredPct);
    const direction =
      boundedPct < latestRawPctRef.current
        ? "left"
        : boundedPct > latestRawPctRef.current
          ? "right"
          : null;
    const anchor = getPreviewAnchor(markerId, boundedPct);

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
    const previewDx = ((boundedPct - startPositionRef.current) / 100) * rectRef.current.width;
    x.set(previewDx);
    onPreviewChange(buildPreview(boundedPct, direction, latestAnchorTrailRef.current));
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
    if (!draggingRef.current) return;
    flush();
    draggingRef.current = false;
    onCommit(markerId, latestRawPctRef.current, latestAnchorTrailRef.current);
    onPreviewChange(null);
    lockedDirectionRef.current = null;
    anchorTrailRef.current = [];
    latestAnchorTrailRef.current = [];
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
        draggingRef.current = true;
        rectRef.current = timelineRef.current?.getBoundingClientRect() ?? null;
        startClientXRef.current = e.clientX;
        startPositionRef.current = (startPx / trackWidthPx) * 100;
        latestRawPctRef.current = (startPx / trackWidthPx) * 100;
        lockedDirectionRef.current = null;
        anchorTrailRef.current = [];
        latestAnchorTrailRef.current = [];
        x.set(0);
        onPreviewChange(buildPreview(startPositionRef.current, null, []));
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return;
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
