"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  buildPlaybackPlanForMarkers,
  getCompositionTimeFromSegmentSourceTime,
  getCompositionTimeForMarker,
  getPlaybackSegmentAtTime,
  getPlaybackSegmentLocalTimeMs,
  getPlaybackSegmentSourceTimeMs,
  getSourceTimeFromCompositionTime,
} from "@/lib/playback-plan";
import { usePlaybackStore } from "@/stores/use-playback-store";
import { getTimelineScaleFromZoom, useTimelineStore } from "@/stores/use-timeline-store";
import { useUiStore } from "@/stores/use-ui-store";
import videoFrame from "@/assets/video-frame.jpg";
import {
  formatTime,
  TIMELINE_PLAYBACK_PREVIEW_THROTTLE_MS,
} from "@/screens/ads/constants";
import { MarkersPanel } from "@/screens/ads/components/MarkersPanel";
import { Overlays } from "@/screens/ads/components/Overlays";
import { PlayerPanel } from "@/screens/ads/components/PlayerPanel";
import { TimelinePanel } from "@/screens/ads/components/TimelinePanel";
import type { LibraryAd, Marker, TimelineAdMap, TimelineMarkerPreview, TimelineRenderMarker } from "@/screens/ads/types";
import type { AdsEditorView, PlaybackPlan } from "@/types/domain";

const PUBLISHED_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const formatPublishedDate = (publishedAt: string | null) => {
  if (!publishedAt) return "Unpublished";
  const parsedDate = new Date(publishedAt);
  if (Number.isNaN(parsedDate.getTime())) {
    return "Unpublished";
  }
  return PUBLISHED_DATE_FORMATTER.format(parsedDate);
};

const getMedianDurationMs = (durations: number[]) => {
  if (!durations.length) return 30_000;
  const sorted = [...durations].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 30_000;
};

const getVideoStatusLabel = (ingestStatus: string, hasStreamUrl: boolean) => {
  if (ingestStatus === "uploading") return "Uploading video...";
  if (ingestStatus === "processing") return "Preparing video for playback...";
  if (ingestStatus === "error") return "Video processing failed.";
  if (!hasStreamUrl) return "Waiting for a playback URL...";
  return null;
};

export default function Index({ episodeId }: { episodeId: string }) {
  const queryClient = useQueryClient();
  const {
    overlay,
    activeMarkerId,
    editingMarkerId,
    setActiveMarkerId,
    setSelectedEpisodeId,
    openCreateMarker,
    startEditingMarker,
    pendingMarkerKind,
    choosePendingMarkerKind,
    openStaticPicker,
    openAbPicker,
    selectStaticAd,
    toggleAbAd,
    resetMarkerFlow,
    selectedStaticAdId,
    selectedAbAdIds,
    pendingMarkerTimeMs,
  } = useUiStore();
  const selectedEpisodeId = episodeId;
  const {
    zoom,
    timelineScale,
    setZoom,
    undo,
    redo,
    playhead,
    setPlayhead,
    hydrateTimeline,
  } = useTimelineStore();
  const {
    currentTimeMs,
    durationMs,
    isPlaying,
    setActiveSegment,
    setTimeMs,
    setDurationMs,
    togglePlay,
    hydratePlayback,
  } = usePlaybackStore();

  const videoRef = useRef<HTMLVideoElement>(null);
  const hydratedEpisodeIdRef = useRef<string | null>(null);
  const lastSavedSessionSignatureRef = useRef<string | null>(null);
  const requestedWaveformAssetIdRef = useRef<string | null>(null);
  const loggedWaveformAssetIdRef = useRef<string | null>(null);
  const loggedSegmentSignatureRef = useRef<string | null>(null);
  const playbackRafRef = useRef<number | null>(null);
  const playbackPreviewTimerRef = useRef<number | null>(null);
  const queuedPlaybackPreviewRef = useRef<TimelineMarkerPreview | null>(null);
  const lastPlaybackPreviewSyncAtRef = useRef(0);
  const [seekToken, setSeekToken] = useState(0);
  const [playbackPreview, setPlaybackPreview] = useState<TimelineMarkerPreview | null>(null);

  useEffect(() => {
    return () => {
      if (playbackPreviewTimerRef.current !== null) {
        window.clearTimeout(playbackPreviewTimerRef.current);
        playbackPreviewTimerRef.current = null;
      }
      queuedPlaybackPreviewRef.current = null;
    };
  }, []);

  const handleMarkerPreviewChange = useCallback(
    (nextPreview: TimelineMarkerPreview | null) => {
      if (!nextPreview) {
        if (playbackPreviewTimerRef.current !== null) {
          window.clearTimeout(playbackPreviewTimerRef.current);
          playbackPreviewTimerRef.current = null;
        }
        queuedPlaybackPreviewRef.current = null;
        lastPlaybackPreviewSyncAtRef.current = Date.now();
        setPlaybackPreview(null);
        return;
      }

      queuedPlaybackPreviewRef.current = nextPreview;
      const now = Date.now();
      const elapsed = now - lastPlaybackPreviewSyncAtRef.current;
      const schedulePreview =
        playbackPreview === null || elapsed < TIMELINE_PLAYBACK_PREVIEW_THROTTLE_MS;

      if (!schedulePreview) {
        lastPlaybackPreviewSyncAtRef.current = now;
        setPlaybackPreview(nextPreview);
        return;
      }

      if (playbackPreviewTimerRef.current !== null) {
        return;
      }

      const delay = playbackPreview === null
        ? TIMELINE_PLAYBACK_PREVIEW_THROTTLE_MS
        : TIMELINE_PLAYBACK_PREVIEW_THROTTLE_MS - elapsed;

      playbackPreviewTimerRef.current = window.setTimeout(() => {
        playbackPreviewTimerRef.current = null;
        const queuedPreview = queuedPlaybackPreviewRef.current;
        if (!queuedPreview) {
          return;
        }

        lastPlaybackPreviewSyncAtRef.current = Date.now();
        setPlaybackPreview(queuedPreview);
      }, Math.max(0, delay));
    },
    [playbackPreview],
  );

  useEffect(() => {
    setSelectedEpisodeId(episodeId);
  }, [episodeId, setSelectedEpisodeId]);

  const invalidateEditorView = () =>
    queryClient.invalidateQueries({
      queryKey: ["editor-view", selectedEpisodeId],
    });

  const {
    data: editorView,
    isLoading: isEditorViewLoading,
    error: editorViewError,
  } = useQuery({
    queryKey: ["editor-view", selectedEpisodeId],
    queryFn: () => api.getEditorView(selectedEpisodeId),
  });

  const selectedEpisode = editorView?.episode ?? null;
  const selectedVideo = editorView?.mainVideoAsset ?? null;
  const markerRows = useMemo(() => editorView?.markers ?? [], [editorView?.markers]);
  const adRows = useMemo(() => editorView?.adAssets ?? [], [editorView?.adAssets]);
  const waveformData = editorView?.waveform ?? null;
  const playbackPlan = editorView?.playbackPlan ?? null;
  const session = editorView?.session ?? null;
  const preferredAdSelections = session?.draftState.preferredAdSelections;

  const basePlaybackPlan = useMemo<PlaybackPlan | null>(() => {
    if (playbackPlan) {
      return playbackPlan;
    }

    if (!selectedVideo) {
      return null;
    }

    return {
      composedDurationMs: selectedVideo.durationMs,
      segments: [
        {
          id: `episode:${selectedVideo.id}`,
          kind: "episode",
          assetId: selectedVideo.id,
          assetTitle: selectedVideo.title,
          providerAssetId: selectedVideo.providerAssetId,
          streamUrl: selectedVideo.streamUrl,
          playbackHlsUrl: selectedVideo.playbackHlsUrl,
          playbackDashUrl: selectedVideo.playbackDashUrl,
          compositionStartMs: 0,
          compositionEndMs: selectedVideo.durationMs,
          sourceStartMs: 0,
          sourceEndMs: selectedVideo.durationMs,
          markerId: null,
          markerTimeMs: null,
        },
      ],
    };
  }, [playbackPlan, selectedVideo]);

  const previewMarkerSourceTimeById = useMemo(() => {
    if (!playbackPreview || !basePlaybackPlan || !selectedVideo) {
      return null;
    }

    const previewLookupPlan = buildPlaybackPlanForMarkers(
      selectedVideo,
      markerRows.filter((marker) => marker.id !== playbackPreview.markerId),
      adRows,
      preferredAdSelections,
    );

    const compositionTimeMs =
      (playbackPreview.rawStartPct / 100) * Math.max(basePlaybackPlan.composedDurationMs, 1);
    const previewSourceTimeMs = Math.floor(
      getSourceTimeFromCompositionTime(previewLookupPlan, compositionTimeMs),
    );

    console.log("[playback-plan] preview-source-map", {
      episodeId: selectedEpisodeId,
      markerId: playbackPreview.markerId,
      rawStartPct: playbackPreview.rawStartPct,
      previewCompositionTimeMs: compositionTimeMs,
      previewSourceTimeMs,
      lookupDurationMs: previewLookupPlan.composedDurationMs,
    });

    return {
      [playbackPreview.markerId]: previewSourceTimeMs,
    };
  }, [
    adRows,
    basePlaybackPlan,
    playbackPreview,
    markerRows,
    preferredAdSelections,
    selectedEpisodeId,
    selectedVideo,
  ]);

  const previewMarkerRows = useMemo(
    () =>
      !previewMarkerSourceTimeById
        ? markerRows
        : markerRows.map((marker) =>
            previewMarkerSourceTimeById[marker.id] === undefined
              ? marker
              : {
                  ...marker,
                  timeMs: previewMarkerSourceTimeById[marker.id],
                },
          ),
    [markerRows, previewMarkerSourceTimeById],
  );

  const effectivePlaybackPlan = useMemo<PlaybackPlan | null>(() => {
    if (!selectedVideo) {
      return basePlaybackPlan;
    }

    if (!playbackPreview) {
      return basePlaybackPlan;
    }

    return buildPlaybackPlanForMarkers(
      selectedVideo,
      previewMarkerRows,
      adRows,
      preferredAdSelections,
    );
  }, [adRows, basePlaybackPlan, playbackPreview, preferredAdSelections, previewMarkerRows, selectedVideo]);

  const markerCompositionStartById = useMemo(
    () =>
      Object.fromEntries(
        markerRows.map((marker) => [
          marker.id,
          effectivePlaybackPlan
            ? getCompositionTimeForMarker(effectivePlaybackPlan, marker.id, marker.timeMs)
            : marker.timeMs,
        ]),
      ),
    [effectivePlaybackPlan, markerRows],
  );

  const baseMarkerCompositionStartById = useMemo(
    () =>
      Object.fromEntries(
        markerRows.map((marker) => [
          marker.id,
          basePlaybackPlan
            ? getCompositionTimeForMarker(basePlaybackPlan, marker.id, marker.timeMs)
            : marker.timeMs,
        ]),
      ),
    [basePlaybackPlan, markerRows],
  );

  const basePlaybackSegmentByMarkerId = useMemo(
    () =>
      new Map(
        (basePlaybackPlan?.segments ?? [])
          .filter((segment) => segment.markerId)
          .map((segment) => [segment.markerId!, segment]),
      ),
    [basePlaybackPlan],
  );

  useEffect(() => {
    if (!playbackPreview || !effectivePlaybackPlan) {
      return;
    }

    const previewActiveSegment = getPlaybackSegmentAtTime(
      effectivePlaybackPlan,
      currentTimeMs,
    );
    const baseActiveSegment = basePlaybackPlan
      ? getPlaybackSegmentAtTime(basePlaybackPlan, currentTimeMs)
      : null;
    const previewMarker = previewMarkerRows.find(
      (marker) => marker.id === playbackPreview.markerId,
    );

    console.log("[playback-plan] preview-active", {
      episodeId: selectedEpisodeId,
      markerId: playbackPreview.markerId,
      rawStartPct: playbackPreview.rawStartPct,
      composedDurationMs: effectivePlaybackPlan.composedDurationMs,
      previewMarkerSourceTimeMs: previewMarker?.timeMs ?? null,
      previewMarkerBaseCompositionMs:
        baseMarkerCompositionStartById[playbackPreview.markerId] ?? null,
      previewMarkerEffectiveCompositionMs:
        markerCompositionStartById[playbackPreview.markerId] ?? null,
      basePlanComposedDurationMs: basePlaybackPlan?.composedDurationMs ?? null,
      previewPlanComposedDurationMs: effectivePlaybackPlan.composedDurationMs,
      baseActiveSegment: baseActiveSegment
        ? {
            id: baseActiveSegment.id,
            kind: baseActiveSegment.kind,
            assetId: baseActiveSegment.assetId,
            compositionStartMs: baseActiveSegment.compositionStartMs,
            compositionEndMs: baseActiveSegment.compositionEndMs,
          }
        : null,
      previewActiveSegment: previewActiveSegment
        ? {
            id: previewActiveSegment.id,
            kind: previewActiveSegment.kind,
            assetId: previewActiveSegment.assetId,
            compositionStartMs: previewActiveSegment.compositionStartMs,
            compositionEndMs: previewActiveSegment.compositionEndMs,
          }
        : null,
    });
  }, [
    baseMarkerCompositionStartById,
    basePlaybackPlan,
    currentTimeMs,
    effectivePlaybackPlan,
    markerCompositionStartById,
    playbackPreview,
    previewMarkerRows,
    selectedEpisodeId,
  ]);

  const activeSegment = useMemo(
    () =>
      effectivePlaybackPlan
        ? getPlaybackSegmentAtTime(effectivePlaybackPlan, currentTimeMs)
        : null,
    [currentTimeMs, effectivePlaybackPlan],
  );
  const activeStreamUrl = activeSegment?.streamUrl ?? selectedVideo?.streamUrl;
  const activeSegmentLocalTimeMs = activeSegment
    ? getPlaybackSegmentLocalTimeMs(activeSegment, currentTimeMs)
    : currentTimeMs;
  const activeSourceTimeMs = activeSegment
    ? getPlaybackSegmentSourceTimeMs(activeSegment, currentTimeMs)
    : currentTimeMs;

  const syncVideoAssetQuery = useQuery({
    queryKey: [
      "video-asset-sync",
      selectedVideo?.id,
      selectedVideo?.ingestStatus,
      selectedVideo?.playbackHlsUrl,
      selectedVideo?.durationMs,
    ],
    queryFn: () => api.syncVideoAsset(selectedVideo!.id),
    enabled:
      !!selectedVideo?.providerAssetId &&
      (selectedVideo.ingestStatus !== "ready" ||
        !selectedVideo.playbackHlsUrl ||
        selectedVideo.durationMs <= 0),
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
    retry: false,
  });

  useEffect(() => {
    if (!syncVideoAssetQuery.data) return;
    queryClient.setQueryData<AdsEditorView | undefined>(
      ["editor-view", selectedEpisodeId],
        (current) =>
          current
            ? {
                ...current,
                mainVideoAsset: syncVideoAssetQuery.data,
                playbackPlan: {
                  ...current.playbackPlan,
                  segments: current.playbackPlan.segments.map((segment) =>
                    segment.kind === "episode" && segment.assetId === syncVideoAssetQuery.data.id
                      ? {
                          ...segment,
                          streamUrl: syncVideoAssetQuery.data.streamUrl,
                          playbackHlsUrl: syncVideoAssetQuery.data.playbackHlsUrl,
                          playbackDashUrl: syncVideoAssetQuery.data.playbackDashUrl,
                          providerAssetId: syncVideoAssetQuery.data.providerAssetId,
                        }
                      : segment,
                  ),
                },
              }
            : current,
    );
  }, [queryClient, selectedEpisodeId, syncVideoAssetQuery.data]);

  const generateWaveformMutation = useMutation({
    mutationFn: ({ assetId }: { assetId: string }) => api.generateWaveform(assetId),
    onMutate: ({ assetId }) => {
      console.log("[waveform-client] generate:start", {
        episodeId: selectedEpisodeId,
        assetId,
        provider: selectedVideo?.provider,
        providerAssetId: selectedVideo?.providerAssetId,
        ingestStatus: selectedVideo?.ingestStatus,
        playbackHlsUrl: selectedVideo?.playbackHlsUrl,
      });
    },
    onSuccess: (waveform, { assetId }) => {
      console.log("[waveform-client] generate:success", {
        episodeId: selectedEpisodeId,
        assetId,
        durationMs: waveform.durationMs,
        sampleCount: waveform.samples.length,
        samplesPerSecond: waveform.samplesPerSecond,
      });
      queryClient.setQueryData<AdsEditorView | undefined>(
        ["editor-view", selectedEpisodeId],
        (current) => {
          if (!current || current.mainVideoAsset.id !== assetId) {
            return current;
          }

          return {
            ...current,
            waveform,
            mainVideoAsset: {
              ...current.mainVideoAsset,
              durationMs: Math.max(current.mainVideoAsset.durationMs, waveform.durationMs),
            },
          };
        },
      );
    },
    onError: (error, { assetId }) => {
      console.error("[waveform-client] generate:failure", {
        episodeId: selectedEpisodeId,
        assetId,
        message: error instanceof Error ? error.message : "Unknown waveform error",
      });
    },
  });

  useEffect(() => {
    if (!selectedVideo?.id) {
      loggedWaveformAssetIdRef.current = null;
      return;
    }

    if (!waveformData) {
      loggedWaveformAssetIdRef.current = null;
      return;
    }

    const cacheSignature = `${selectedVideo.id}:${waveformData.samples.length}:${waveformData.durationMs}`;
    if (loggedWaveformAssetIdRef.current === cacheSignature) {
      return;
    }

    loggedWaveformAssetIdRef.current = cacheSignature;
    console.log("[waveform-client] cache-present", {
      episodeId: selectedEpisodeId,
      assetId: selectedVideo.id,
      provider: selectedVideo.provider,
      providerAssetId: selectedVideo.providerAssetId,
      durationMs: waveformData.durationMs,
      sampleCount: waveformData.samples.length,
      samplesPerSecond: waveformData.samplesPerSecond,
    });
  }, [selectedEpisodeId, selectedVideo, waveformData]);

  useEffect(() => {
    if (!selectedVideo?.id || waveformData || generateWaveformMutation.isPending) {
      return;
    }
    if (requestedWaveformAssetIdRef.current === selectedVideo.id) {
      return;
    }
    if (selectedVideo.ingestStatus !== "ready") {
      return;
    }

    requestedWaveformAssetIdRef.current = selectedVideo.id;
    console.log("[waveform-client] generate:requested", {
      episodeId: selectedEpisodeId,
      assetId: selectedVideo.id,
      provider: selectedVideo.provider,
      providerAssetId: selectedVideo.providerAssetId,
      ingestStatus: selectedVideo.ingestStatus,
      playbackHlsUrl: selectedVideo.playbackHlsUrl,
    });
    generateWaveformMutation.mutate({ assetId: selectedVideo.id });
  }, [generateWaveformMutation, selectedEpisodeId, selectedVideo, waveformData]);

  useEffect(() => {
    if (waveformData || !selectedVideo?.id) {
      requestedWaveformAssetIdRef.current = selectedVideo?.id ?? null;
    }
  }, [selectedVideo?.id, waveformData]);

  const saveEditorSessionMutation = useMutation({
    mutationFn: (payload: Parameters<typeof api.saveEditorSession>[1]) =>
      api.saveEditorSession(selectedEpisodeId, payload),
    onSuccess: (_, payload) => {
      lastSavedSessionSignatureRef.current = JSON.stringify(payload);
    },
  });

  useEffect(() => {
    if (!editorView || hydratedEpisodeIdRef.current === selectedEpisodeId) {
      return;
    }

    const initialZoom = session?.zoom ?? 0;
    const initialTimelineScale = session?.timelineScale ?? getTimelineScaleFromZoom(initialZoom);
    const initialDurationMs = Math.max(
      effectivePlaybackPlan?.composedDurationMs ?? selectedVideo?.durationMs ?? 0,
      0,
    );
    const initialTimeMs = Math.min(session?.playheadMs ?? 0, initialDurationMs || 0);
    const initialPlayhead = initialDurationMs > 0 ? (initialTimeMs / initialDurationMs) * 100 : 0;
    const initialSegment = effectivePlaybackPlan
      ? getPlaybackSegmentAtTime(effectivePlaybackPlan, initialTimeMs)
      : null;
    const initialDraftState = {
      markers: markerRows,
      ...(preferredAdSelections
        ? { preferredAdSelections }
        : {}),
    };

    hydratePlayback({
      currentTimeMs: initialTimeMs,
      durationMs: initialDurationMs,
      isPlaying: false,
      activeSegmentId: initialSegment?.id ?? null,
      activeAssetId: initialSegment?.assetId ?? null,
    });
    hydrateTimeline({
      zoom: initialZoom,
      playhead: initialPlayhead,
      timelineScale: initialTimelineScale,
    });
    lastSavedSessionSignatureRef.current = JSON.stringify({
      playheadMs: initialTimeMs,
      zoom: initialZoom,
      timelineScale: initialTimelineScale,
      draftState: initialDraftState,
    });
    hydratedEpisodeIdRef.current = selectedEpisodeId;
  }, [
    editorView,
    hydratePlayback,
    hydrateTimeline,
    markerRows,
    effectivePlaybackPlan,
    preferredAdSelections,
    selectedEpisodeId,
    selectedVideo?.durationMs,
    session,
  ]);

  useEffect(() => {
    const nextDurationMs = Math.max(
      effectivePlaybackPlan?.composedDurationMs ?? selectedVideo?.durationMs ?? 0,
      0,
    );
    if (!nextDurationMs) {
      return;
    }

    setDurationMs(nextDurationMs);
  }, [effectivePlaybackPlan?.composedDurationMs, selectedVideo?.durationMs, setDurationMs]);

  const durationMsForTimeline = Math.max(
    effectivePlaybackPlan?.composedDurationMs ?? 0,
    durationMs,
    1,
  );

  const seekCompositionTimeMs = useMemo(
    () => (nextTimeMs: number) => {
      const boundedTimeMs = Math.min(
        Math.max(nextTimeMs, 0),
        Math.max(durationMsForTimeline, 0),
      );
      setTimeMs(boundedTimeMs);
      if (durationMsForTimeline > 0) {
        setPlayhead((boundedTimeMs / durationMsForTimeline) * 100);
      }
      setSeekToken((token) => token + 1);
    },
    [durationMsForTimeline, setPlayhead, setTimeMs],
  );

  const sessionPayload = useMemo(() => ({
    playheadMs: Math.max(0, Math.floor(currentTimeMs)),
    zoom,
    timelineScale,
    draftState: {
      markers: markerRows,
      ...(preferredAdSelections
        ? { preferredAdSelections }
        : {}),
    },
  }), [currentTimeMs, markerRows, preferredAdSelections, timelineScale, zoom]);

  const sessionSignature = useMemo(
    () => JSON.stringify(sessionPayload),
    [sessionPayload],
  );

  useEffect(() => {
    if (!editorView || hydratedEpisodeIdRef.current !== selectedEpisodeId) {
      return;
    }
    if (saveEditorSessionMutation.isPending) {
      return;
    }
    if (sessionSignature === lastSavedSessionSignatureRef.current) {
      return;
    }

    const timeoutId = window.setTimeout(() => {
      saveEditorSessionMutation.mutate(sessionPayload);
    }, 600);

    return () => window.clearTimeout(timeoutId);
  }, [
    editorView,
    saveEditorSessionMutation,
    selectedEpisodeId,
    sessionPayload,
    sessionSignature,
  ]);

  const mapCompositionMsToSourceMs = useMemo(
    () =>
      effectivePlaybackPlan
        ? (compositionTimeMs: number) =>
            getSourceTimeFromCompositionTime(effectivePlaybackPlan, compositionTimeMs)
        : (compositionTimeMs: number) => compositionTimeMs,
    [effectivePlaybackPlan],
  );

  const markers = useMemo<Marker[]>(() => {
    return [...markerRows]
      .sort((a, b) => a.timeMs - b.timeMs)
      .map((marker) => {
        const compositionStartMs =
          baseMarkerCompositionStartById[marker.id] ?? marker.timeMs;

        return {
          id: marker.id,
          time: formatTime(compositionStartMs),
          kind:
            marker.kind === "a_b"
              ? "A/B"
              : marker.kind === "auto"
                ? "Auto"
                : "Static",
          color:
            marker.kind === "a_b"
              ? "bg-tag-ab"
              : marker.kind === "auto"
                ? "bg-tag-auto"
                : "bg-tag-static",
          position: (compositionStartMs / durationMsForTimeline) * 100,
          isSelected: marker.id === activeMarkerId,
        };
      });
  }, [
    activeMarkerId,
    baseMarkerCompositionStartById,
    durationMsForTimeline,
    markerRows,
  ]);

  const adById: TimelineAdMap = Object.fromEntries(
    adRows.map((ad) => [ad.id, ad]),
  );
  const assetThumbnailById = useMemo(
    () => {
      const entries: Array<[string, string]> = [];

      if (selectedVideo) {
        entries.push([selectedVideo.id, selectedVideo.thumbnailUrl]);
      }

      for (const ad of adRows) {
        entries.push([ad.id, ad.thumbnailUrl]);
        if (ad.videoAssetId) {
          entries.push([ad.videoAssetId, ad.thumbnailUrl]);
        }
      }

      return new Map<string, string>(entries);
    },
    [adRows, selectedVideo],
  );

  const timelineMarkers = useMemo<TimelineRenderMarker[]>(() => {
    const autoDurationMs = getMedianDurationMs(adRows.map((ad) => ad.durationMs));
    return [...markerRows]
      .sort((a, b) => a.timeMs - b.timeMs)
      .flatMap((marker): TimelineRenderMarker[] => {
        const compositionStartMs =
          baseMarkerCompositionStartById[marker.id] ?? marker.timeMs;
        const resolvedSegment = basePlaybackSegmentByMarkerId.get(marker.id);
        const startPct = (compositionStartMs / durationMsForTimeline) * 100;
        const timeLabel = formatTime(compositionStartMs);

        if (marker.kind === "auto") {
          return [{
            id: marker.id,
            kind: "auto" as const,
            timeMs: compositionStartMs,
            durationMs:
              resolvedSegment
                ? resolvedSegment.compositionEndMs - resolvedSegment.compositionStartMs
                : autoDurationMs,
            timeLabel,
            startPct,
            isSelected: marker.id === activeMarkerId,
            autoPoolTag: marker.autoPoolTag ?? null,
          }];
        }

        if (marker.kind === "static" && marker.staticAdId) {
          const staticAd = adById[marker.staticAdId];
          if (!staticAd) return [];
          return [{
            id: marker.id,
            kind: "static" as const,
            timeMs: compositionStartMs,
            durationMs:
              resolvedSegment
                ? resolvedSegment.compositionEndMs - resolvedSegment.compositionStartMs
                : staticAd.durationMs,
            timeLabel,
            startPct,
            isSelected: marker.id === activeMarkerId,
            staticAdId: marker.staticAdId,
          }];
        }

        if (marker.kind === "a_b" && marker.abAdIds?.length) {
          const abDurationMs = Math.max(
            ...marker.abAdIds.map((id) => adById[id]?.durationMs ?? 0),
          );
          if (!abDurationMs) return [];
          return [{
            id: marker.id,
            kind: "a_b" as const,
            timeMs: compositionStartMs,
            durationMs:
              resolvedSegment
                ? resolvedSegment.compositionEndMs - resolvedSegment.compositionStartMs
                : abDurationMs,
            timeLabel,
            startPct,
            isSelected: marker.id === activeMarkerId,
            abAdIds: marker.abAdIds,
          }];
        }

        return [];
      });
  }, [
    activeMarkerId,
    adById,
    adRows,
    baseMarkerCompositionStartById,
    basePlaybackSegmentByMarkerId,
    durationMsForTimeline,
    markerRows,
  ]);

  const libraryAds = useMemo<LibraryAd[]>(() => {
    return adRows.map((ad) => ({
      id: ad.id,
      title: ad.title,
      meta: `${Math.floor(ad.durationMs / 1000)}s`,
      brand: ad.brand,
      series: ad.campaign,
      image: ad.thumbnailUrl || videoFrame.src,
    }));
  }, [adRows]);

  const renderedMarkers = useMemo(
    () => timelineMarkers.slice().sort((a, b) => a.startPct - b.startPct),
    [timelineMarkers],
  );

  useEffect(() => {
    setActiveSegment({
      activeSegmentId: activeSegment?.id ?? null,
      activeAssetId: activeSegment?.assetId ?? null,
    });

    if (!activeSegment) {
      loggedSegmentSignatureRef.current = null;
      return;
    }

    const signature = `${activeSegment.id}:${activeSegment.assetId}:${activeSegment.streamUrl}`;
    if (loggedSegmentSignatureRef.current === signature) {
      return;
    }

    loggedSegmentSignatureRef.current = signature;
    console.log("[playback-plan] active-segment", {
      episodeId: selectedEpisodeId,
      segmentId: activeSegment.id,
      kind: activeSegment.kind,
      assetId: activeSegment.assetId,
      assetTitle: activeSegment.assetTitle,
      markerId: activeSegment.markerId,
      compositionStartMs: activeSegment.compositionStartMs,
      compositionEndMs: activeSegment.compositionEndMs,
      sourceStartMs: activeSegment.sourceStartMs,
      sourceEndMs: activeSegment.sourceEndMs,
      segmentLocalTimeMs: activeSegmentLocalTimeMs,
      sourceTimeMs: activeSourceTimeMs,
      streamUrl: activeSegment.streamUrl,
    });
  }, [
    activeSegmentLocalTimeMs,
    activeSegment,
    activeSegment?.assetId,
    activeSourceTimeMs,
    selectedEpisodeId,
    setActiveSegment,
  ]);

  const updateMarkersMutation = useMutation({
    mutationFn: (updates: Array<{ id: string; startPct: number }>) => {
      const payload = updates.map((update) => {
        const compositionTimeMs = (update.startPct / 100) * durationMsForTimeline;
        return {
          id: update.id,
          timeMs: Math.floor(mapCompositionMsToSourceMs(compositionTimeMs)),
        };
      });

      queryClient.setQueryData<AdsEditorView | undefined>(
        ["editor-view", selectedEpisodeId],
        (current) => {
          if (!current) {
            return current;
          }

          const payloadById = new Map(payload.map((entry) => [entry.id, entry.timeMs]));
          const nextMarkers = current.markers.map((marker) =>
            payloadById.has(marker.id)
              ? {
                  ...marker,
                  timeMs: payloadById.get(marker.id) ?? marker.timeMs,
                }
              : marker,
          );

          return {
            ...current,
            markers: nextMarkers,
            playbackPlan: buildPlaybackPlanForMarkers(
              current.mainVideoAsset,
              nextMarkers,
              current.adAssets,
              current.session?.draftState.preferredAdSelections,
            ),
          };
        },
      );

      return api.updateMarkersBatch(payload);
    },
    onSuccess: invalidateEditorView,
  });

  const deleteMarkerMutation = useMutation({
    mutationFn: (id: string) => api.deleteMarker(id),
    onSuccess: invalidateEditorView,
  });

  const persistMarkerWithPayload = (
    kind: "auto" | "static" | "a_b",
    options?: { staticAdId?: string; abAdIds?: string[] },
  ) => {
    const compositionTimeMs = pendingMarkerTimeMs ?? currentTimeMs;
    const payload = {
      episodeId: selectedEpisodeId,
      kind,
      timeMs: Math.max(0, Math.floor(mapCompositionMsToSourceMs(compositionTimeMs))),
      staticAdId: options?.staticAdId,
      abAdIds: options?.abAdIds,
      autoPoolTag: kind === "auto" ? "default" : undefined,
    };
    const request = editingMarkerId
      ? api.updateMarker(editingMarkerId, payload)
      : api.createMarker(payload);

    void request.then((createdMarker) => {
      void invalidateEditorView();
      setActiveMarkerId(createdMarker.id);
      resetMarkerFlow();
    });
  };

  const handleEditMarker = (id: string) => {
    const marker = markerRows.find((row) => row.id === id);
    if (!marker) return;
    startEditingMarker({
      markerId: marker.id,
      kind: marker.kind,
      timeMs: marker.timeMs,
      staticAdId: marker.staticAdId,
      abAdIds: marker.abAdIds,
    });
  };

  const handlePlayheadChange = (pct: number) => {
    seekCompositionTimeMs((pct / 100) * durationMsForTimeline);
  };

  const handleMediaTimeUpdate = useCallback((mediaTimeMs: number) => {
    if (!activeSegment) {
      setTimeMs(mediaTimeMs);
      if (durationMsForTimeline > 0) {
        setPlayhead((mediaTimeMs / durationMsForTimeline) * 100);
      }
      return;
    }

    const nextCompositionTimeMs = getCompositionTimeFromSegmentSourceTime(
      activeSegment,
      mediaTimeMs,
    );
    setTimeMs(nextCompositionTimeMs);
    if (durationMsForTimeline > 0) {
      setPlayhead((nextCompositionTimeMs / durationMsForTimeline) * 100);
    }
  }, [activeSegment, durationMsForTimeline, setPlayhead, setTimeMs]);

  const handleSkipByMs = (deltaMs: number) => {
    seekCompositionTimeMs(currentTimeMs + deltaMs);
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.code !== "Space") return;
      event.preventDefault();
      togglePlay();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay]);

  useEffect(() => {
    if (!isPlaying) {
      if (playbackRafRef.current !== null) {
        cancelAnimationFrame(playbackRafRef.current);
        playbackRafRef.current = null;
      }
      return;
    }

    const samplePlayback = () => {
      const player = videoRef.current;
      if (player && !player.paused && !player.ended && player.readyState >= 2) {
        handleMediaTimeUpdate(Math.round(player.currentTime * 1000));
      }

      playbackRafRef.current = requestAnimationFrame(samplePlayback);
    };

    playbackRafRef.current = requestAnimationFrame(samplePlayback);
    return () => {
      if (playbackRafRef.current !== null) {
        cancelAnimationFrame(playbackRafRef.current);
        playbackRafRef.current = null;
      }
    };
  }, [activeSegment?.id, activeStreamUrl, handleMediaTimeUpdate, isPlaying]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player) return;
    if (isPlaying) {
      void player.play().catch((error) => {
        console.error("[playback-plan] play-failed", {
          episodeId: selectedEpisodeId,
          segmentId: activeSegment?.id ?? null,
          assetId: activeSegment?.assetId ?? null,
          message: error instanceof Error ? error.message : String(error),
        });
      });
      return;
    }
    player.pause();
  }, [activeSegment?.assetId, activeSegment?.id, activeStreamUrl, isPlaying, selectedEpisodeId]);

  const waveformStatus = waveformData?.samples.length
    ? "ready"
    : generateWaveformMutation.isPending
      ? "loading"
      : generateWaveformMutation.isError
        ? "error"
        : selectedVideo?.ingestStatus === "ready"
          ? "loading"
          : "idle";

  const waveformStatusLabel = waveformStatus === "loading"
    ? "Generating waveform..."
    : waveformStatus === "error"
      ? "Waveform generation failed. Reload to retry."
      : selectedVideo?.ingestStatus !== "ready"
        ? "Waveform will appear when the video is ready."
        : null;

  const playerStatusLabel = selectedVideo
    ? getVideoStatusLabel(selectedVideo.ingestStatus, Boolean(activeStreamUrl))
    : "No episode video found.";
  const activePoster =
    (activeSegment?.assetId ? assetThumbnailById.get(activeSegment.assetId) : null) ??
    selectedVideo?.thumbnailUrl ??
    videoFrame.src;

  if (isEditorViewLoading && !editorView) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm font-semibold text-muted-foreground">
        Loading episode editor...
      </div>
    );
  }

  if (editorViewError || !selectedEpisode || !selectedVideo) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center text-sm font-semibold text-destructive">
        {editorViewError instanceof Error ? editorViewError.message : "Unable to load the ads editor."}
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[var(--ads-page-max)] flex-col px-[var(--ads-page-px)] py-[var(--ads-page-py)]">
      <div className="mb-[var(--ads-gap-y)] flex items-center gap-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
        <Link href="/ads" className="flex items-center gap-2 transition-colors hover:text-foreground">
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to episodes</span>
        </Link>
      </div>
      <h1 className="max-w-[var(--ads-title-w)] text-[length:var(--ads-title-size)] font-bold leading-[var(--ads-title-leading)] tracking-tight text-foreground">
        {selectedEpisode.title}
      </h1>
      <p className="mt-[var(--ads-gap-y)] text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-muted-foreground">
        Episode {selectedEpisode.id.replace(/^ep_/, "")} • {formatPublishedDate(selectedEpisode.publishedAt)}
      </p>

      <div className="mt-[var(--ads-gap-y)] grid h-[var(--ads-card-h)] shrink-0 grid-cols-[var(--ads-markers-w)_minmax(0,1fr)] items-stretch gap-[var(--ads-gap-x)]">
        <MarkersPanel
          markers={markers}
          onDelete={(id) => deleteMarkerMutation.mutate(id)}
          onEditMarker={handleEditMarker}
          onSelectMarker={setActiveMarkerId}
          onOpenCreateMarker={() => openCreateMarker(currentTimeMs)}
          onAutoPlace={() => persistMarkerWithPayload("auto")}
        />
        <PlayerPanel
          videoRef={videoRef}
          streamUrl={activeStreamUrl}
          segmentId={activeSegment?.id ?? null}
          statusLabel={playerStatusLabel}
          poster={activePoster}
          isPlaying={isPlaying}
          durationMs={durationMsForTimeline}
          mediaSourceTimeMs={activeSourceTimeMs}
          seekToken={seekToken}
          onMediaTimeUpdate={handleMediaTimeUpdate}
          onSeekToMs={seekCompositionTimeMs}
          onSkipByMs={handleSkipByMs}
          togglePlay={togglePlay}
        />
      </div>

      <TimelinePanel
        currentTime={formatTime(currentTimeMs)}
        zoom={zoom}
        timelineScale={timelineScale}
        durationMs={durationMsForTimeline}
        waveformDurationMs={selectedVideo.durationMs}
        waveformSamples={waveformData?.samples ?? []}
        waveformSamplesPerSecond={waveformData?.samplesPerSecond ?? 3}
        waveformStatus={waveformStatus}
        waveformStatusLabel={waveformStatusLabel}
        setZoom={setZoom}
        undo={undo}
        redo={redo}
        playheadAlignmentToken={seekToken}
        playhead={playhead}
        setPlayhead={handlePlayheadChange}
        mapCompositionMsToSourceMs={mapCompositionMsToSourceMs}
        onSelectMarker={setActiveMarkerId}
        adById={adById}
        onMarkerCommit={(updates) => updateMarkersMutation.mutate(updates)}
        onMarkerPreviewChange={handleMarkerPreviewChange}
        renderedMarkers={renderedMarkers}
      />
      <Overlays
        overlay={overlay}
        libraryAds={libraryAds}
        selectedCount={selectedAbAdIds.length}
        selectedStaticAdId={selectedStaticAdId}
        selectedAbAdIds={selectedAbAdIds}
        onClose={resetMarkerFlow}
        pendingMarkerKind={pendingMarkerKind}
        onConfirmCreateMarkerKind={(kind) => {
          choosePendingMarkerKind(kind);
          if (kind === "auto") {
            persistMarkerWithPayload("auto");
            return;
          }
          if (kind === "static") {
            openStaticPicker();
            return;
          }
          openAbPicker();
        }}
        onSelectStaticAd={selectStaticAd}
        onToggleAbAd={toggleAbAd}
        onConfirmStatic={() => {
          if (!selectedStaticAdId) return;
          persistMarkerWithPayload("static", { staticAdId: selectedStaticAdId });
        }}
        onConfirmAb={() => {
          if (selectedAbAdIds.length < 2) return;
          persistMarkerWithPayload("a_b", { abAdIds: selectedAbAdIds });
        }}
      />
    </div>
  );
}
