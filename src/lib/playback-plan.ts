import type {
  AdAsset,
  AdMarker,
  PlaybackPlan,
  PlaybackSegment,
  VideoAsset,
} from "@/types/domain";

export type ResolvedMarkerAsset = {
  marker: AdMarker;
  asset: AdAsset | null;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

const getSegmentDurationMs = (segment: PlaybackSegment) =>
  Math.max(0, segment.compositionEndMs - segment.compositionStartMs);

export const buildPlaybackPlan = (
  mainAsset: VideoAsset,
  resolvedMarkers: ResolvedMarkerAsset[],
): PlaybackPlan => {
  const sortedMarkers = resolvedMarkers
    .slice()
    .sort((a, b) => a.marker.timeMs - b.marker.timeMs);
  const segments: PlaybackSegment[] = [];
  let cursorSourceMs = 0;
  let cursorCompositionMs = 0;

  for (const { marker, asset } of sortedMarkers) {
    const markerSourceTimeMs = clamp(
      marker.timeMs,
      cursorSourceMs,
      mainAsset.durationMs,
    );

    if (markerSourceTimeMs > cursorSourceMs) {
      const episodeDurationMs = markerSourceTimeMs - cursorSourceMs;
      segments.push({
        id: `episode:${segments.length}`,
        kind: "episode",
        assetId: mainAsset.id,
        assetTitle: mainAsset.title,
        providerAssetId: mainAsset.providerAssetId,
        streamUrl: mainAsset.streamUrl,
        playbackHlsUrl: mainAsset.playbackHlsUrl,
        playbackDashUrl: mainAsset.playbackDashUrl,
        compositionStartMs: cursorCompositionMs,
        compositionEndMs: cursorCompositionMs + episodeDurationMs,
        sourceStartMs: cursorSourceMs,
        sourceEndMs: markerSourceTimeMs,
        markerId: null,
        markerTimeMs: null,
      });
      cursorCompositionMs += episodeDurationMs;
      cursorSourceMs = markerSourceTimeMs;
    }

    if (!asset?.streamUrl) {
      continue;
    }

    const adDurationMs = Math.max(0, asset.durationMs);
    segments.push({
      id: `marker:${marker.id}`,
      kind: "ad",
      assetId: asset.videoAssetId ?? asset.id,
      assetTitle: asset.title,
      providerAssetId: asset.providerAssetId,
      streamUrl: asset.streamUrl,
      playbackHlsUrl: asset.playbackHlsUrl,
      playbackDashUrl: asset.playbackDashUrl,
      compositionStartMs: cursorCompositionMs,
      compositionEndMs: cursorCompositionMs + adDurationMs,
      sourceStartMs: 0,
      sourceEndMs: adDurationMs,
      markerId: marker.id,
      markerTimeMs: markerSourceTimeMs,
    });
    cursorCompositionMs += adDurationMs;
  }

  if (cursorSourceMs < mainAsset.durationMs) {
    const episodeDurationMs = mainAsset.durationMs - cursorSourceMs;
    segments.push({
      id: `episode:${segments.length}`,
      kind: "episode",
      assetId: mainAsset.id,
      assetTitle: mainAsset.title,
      providerAssetId: mainAsset.providerAssetId,
      streamUrl: mainAsset.streamUrl,
      playbackHlsUrl: mainAsset.playbackHlsUrl,
      playbackDashUrl: mainAsset.playbackDashUrl,
      compositionStartMs: cursorCompositionMs,
      compositionEndMs: cursorCompositionMs + episodeDurationMs,
      sourceStartMs: cursorSourceMs,
      sourceEndMs: mainAsset.durationMs,
      markerId: null,
      markerTimeMs: null,
    });
    cursorCompositionMs += episodeDurationMs;
  }

  return {
    composedDurationMs: cursorCompositionMs,
    segments,
  };
};

export const getPrimaryAdById = (adAssets: AdAsset[]) =>
  Object.fromEntries(adAssets.map((asset) => [asset.id, asset]));

export const getResolvedAdForMarker = (
  adAssets: AdAsset[],
  marker: AdMarker,
  preferredAdSelections?: Record<string, string>,
) => {
  const byId = getPrimaryAdById(adAssets);

  if (marker.kind === "static" && marker.staticAdId) {
    return byId[marker.staticAdId] ?? null;
  }

  if (marker.kind === "a_b") {
    const preferred = preferredAdSelections?.[marker.id];
    if (preferred && byId[preferred]) return byId[preferred];
    const fallback = marker.abAdIds?.[0];
    return fallback ? (byId[fallback] ?? null) : null;
  }

  const preferred = preferredAdSelections?.[marker.id];
  if (preferred && byId[preferred]) return byId[preferred];

  return adAssets.find((asset) => asset.status === "active") ?? null;
};

export const buildPlaybackPlanForMarkers = (
  mainAsset: VideoAsset,
  markers: AdMarker[],
  adAssets: AdAsset[],
  preferredAdSelections?: Record<string, string>,
) =>
  buildPlaybackPlan(
    mainAsset,
    markers.map((marker) => ({
      marker,
      asset: getResolvedAdForMarker(adAssets, marker, preferredAdSelections),
    })),
  );

export const getPlaybackSegmentAtTime = (
  plan: PlaybackPlan,
  compositionTimeMs: number,
) => {
  if (!plan.segments.length) return null;

  const boundedTimeMs = clamp(compositionTimeMs, 0, plan.composedDurationMs);
  return (
    plan.segments.find(
      (segment) =>
        boundedTimeMs >= segment.compositionStartMs &&
        boundedTimeMs < segment.compositionEndMs,
    ) ??
    plan.segments.at(-1) ??
    null
  );
};

export const getPlaybackSegmentLocalTimeMs = (
  segment: PlaybackSegment,
  compositionTimeMs: number,
) => {
  const segmentDurationMs = getSegmentDurationMs(segment);
  const localTimeMs = compositionTimeMs - segment.compositionStartMs;
  return clamp(localTimeMs, 0, segmentDurationMs);
};

export const getPlaybackSegmentSourceTimeMs = (
  segment: PlaybackSegment,
  compositionTimeMs: number,
) => {
  const localTimeMs = getPlaybackSegmentLocalTimeMs(segment, compositionTimeMs);
  return clamp(
    segment.sourceStartMs + localTimeMs,
    segment.sourceStartMs,
    segment.sourceEndMs,
  );
};

export const getCompositionTimeFromSegmentSourceTime = (
  segment: PlaybackSegment,
  sourceTimeMs: number,
) => {
  return clamp(
    segment.compositionStartMs + (sourceTimeMs - segment.sourceStartMs),
    segment.compositionStartMs,
    segment.compositionEndMs,
  );
};

export const getCompositionTimeFromSourceTime = (
  plan: PlaybackPlan,
  sourceTimeMs: number,
) => {
  const roundedSourceTimeMs = Math.max(0, sourceTimeMs);

  const adBoundary = plan.segments.find(
    (segment) =>
      segment.kind === "ad" && segment.markerTimeMs === roundedSourceTimeMs,
  );
  if (adBoundary) {
    return adBoundary.compositionStartMs;
  }

  for (const segment of plan.segments) {
    if (segment.kind !== "episode") continue;

    if (roundedSourceTimeMs <= segment.sourceEndMs) {
      return clamp(
        segment.compositionStartMs +
          (roundedSourceTimeMs - segment.sourceStartMs),
        segment.compositionStartMs,
        segment.compositionEndMs,
      );
    }
  }

  return plan.composedDurationMs;
};

export const getSourceTimeFromCompositionTime = (
  plan: PlaybackPlan,
  compositionTimeMs: number,
) => {
  const segment = getPlaybackSegmentAtTime(plan, compositionTimeMs);
  if (!segment) return 0;

  if (segment.kind === "ad") {
    return segment.markerTimeMs ?? 0;
  }

  return getPlaybackSegmentSourceTimeMs(segment, compositionTimeMs);
};

export const getCompositionTimeForMarker = (
  plan: PlaybackPlan,
  markerId: string,
  fallbackSourceTimeMs: number,
) => {
  const segment = plan.segments.find((entry) => entry.markerId === markerId);
  if (segment) {
    return segment.compositionStartMs;
  }

  return getCompositionTimeFromSourceTime(plan, fallbackSourceTimeMs);
};

export const resolveMarkerCompositionStartsToSourceTimes = ({
  mainAsset,
  markers,
  adAssets,
  playbackPlan,
  preferredAdSelections,
  updates,
}: {
  mainAsset: VideoAsset;
  markers: AdMarker[];
  adAssets: AdAsset[];
  playbackPlan: PlaybackPlan;
  preferredAdSelections?: Record<string, string>;
  updates: Array<{ id: string; compositionStartMs: number }>;
}) => {
  const updatedMarkerIds = new Set(updates.map((update) => update.id));
  const lookupPlan = buildPlaybackPlanForMarkers(
    mainAsset,
    markers.filter((marker) => !updatedMarkerIds.has(marker.id)),
    adAssets,
    preferredAdSelections,
  );
  const markerById = new Map(markers.map((marker) => [marker.id, marker]));
  const durationByMarkerId = new Map(
    updates.map((update) => {
      const existingSegment = playbackPlan.segments.find(
        (segment) => segment.markerId === update.id,
      );
      if (existingSegment) {
        return [
          update.id,
          existingSegment.compositionEndMs - existingSegment.compositionStartMs,
        ] as const;
      }

      const marker = markerById.get(update.id);
      const asset = marker
        ? getResolvedAdForMarker(adAssets, marker, preferredAdSelections)
        : null;
      return [update.id, Math.max(asset?.durationMs ?? 0, 0)] as const;
    }),
  );

  const sourceTimeById = new Map<string, number>();
  let insertedDurationBeforeMs = 0;

  updates
    .slice()
    .sort((a, b) => a.compositionStartMs - b.compositionStartMs)
    .forEach((update) => {
      const lookupCompositionStartMs = Math.max(
        0,
        update.compositionStartMs - insertedDurationBeforeMs,
      );
      sourceTimeById.set(
        update.id,
        Math.floor(
          getSourceTimeFromCompositionTime(
            lookupPlan,
            lookupCompositionStartMs,
          ),
        ),
      );
      insertedDurationBeforeMs += durationByMarkerId.get(update.id) ?? 0;
    });

  return updates.map((update) => ({
    id: update.id,
    timeMs: sourceTimeById.get(update.id) ?? 0,
  }));
};
