import type { RefObject } from "react";
import type { AdAsset, MarkerKind } from "@/types/domain";

export type MarkerType = "Auto" | "Static" | "A/B";

export type Marker = {
  id: string;
  time: string;
  kind: MarkerType;
  color: string;
  position: number;
  isSelected: boolean;
};

export type LibraryAd = {
  id: string;
  title: string;
  meta: string;
  brand: string;
  series: string;
  createdAt: string;
  creatorLabel: string;
  image: string;
  selected?: boolean;
};

export type OverlayType =
  | "none"
  | "create-marker"
  | "pick-static-ad"
  | "pick-ab-ads"
  | "ab-results";

// Domain markers are normalized into a timeline-specific render model so each
// visual marker component only receives the data it actually needs.
type TimelineRenderMarkerBase = {
  id: string;
  kind: MarkerKind;
  timeMs: number;
  durationMs: number;
  timeLabel: string;
  startPct: number;
  isSelected: boolean;
};

export type TimelineRenderMarker =
  | (TimelineRenderMarkerBase & {
      kind: "auto";
      autoPoolTag: string | null;
    })
  | (TimelineRenderMarkerBase & {
      kind: "static";
      staticAdId: string;
    })
  | (TimelineRenderMarkerBase & {
      kind: "a_b";
      abAdIds: string[];
    });

export type TimelineAdMap = Record<string, AdAsset>;

export type TimelinePreviewAnchor = {
  markerId: string;
  side: "before" | "after";
  blockBoundaryPct: number;
  blockBoundaryPx: number;
  commitStartPct: number;
  commitStartPx: number;
};

export type TimelineMarkerPreview = {
  markerId: string;
  rawStartPct: number;
  rawStartPx: number;
  pointerViewportPx: number;
  bodyViewportLeftPx: number;
  bodyViewportTopPx: number;
  bodyHeightPx: number;
  resolvedStartPct: number;
  resolvedStartPx: number;
  widthPx: number;
  endPx: number;
  direction: "left" | "right" | null;
  anchorTrail: TimelinePreviewAnchor[];
  resolvedAnchor: TimelinePreviewAnchor | null;
};

export type TimelineDragViewportPreview = {
  markerId: string;
  pointerViewportPx: number;
};

// Marker components share drag/snap interactions, but keep their own data
// contracts so static markers can resolve thumbnails while auto markers stay lean.
export type BaseTimelineMarkerProps = {
  markerId: string;
  startPx: number;
  widthPx: number;
  trackWidthPx: number;
  timeMs: number;
  isSelected: boolean;
  isDragged: boolean;
  timelineRef: RefObject<HTMLDivElement | null>;
  getViewportRect: () => DOMRect | null;
  getScrollLeft: () => number;
  onCommit: (preview: TimelineMarkerPreview) => void;
  onPreviewChange: (preview: TimelineMarkerPreview | null) => void;
  onSelect: (id: string) => void;
  onInteractionStart: (markerId: string) => void;
  onInteractionEnd: (markerId: string) => void;
  clampPreviewPosition: (id: string, desiredPosition: number) => number;
  getPreviewAnchor: (
    id: string,
    rawStartPct: number,
    direction: "left" | "right" | null,
  ) => TimelinePreviewAnchor | null;
};

export type TimelineAutoMarkerProps = BaseTimelineMarkerProps & {
  autoPoolTag: string | null;
};

export type TimelineStaticMarkerProps = BaseTimelineMarkerProps & {
  staticAdId: string;
  adById: TimelineAdMap;
};

export type TimelineABMarkerProps = BaseTimelineMarkerProps & {
  abAdIds: string[];
  adById: TimelineAdMap;
};
