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
  resolveMarkerCompositionStartsToSourceTimes,
  getSourceTimeFromCompositionTime,
} from "@/lib/playback-plan";
import { usePlaybackStore } from "@/stores/use-playback-store";
import { getTimelineScaleFromZoom, useTimelineStore } from "@/stores/use-timeline-store";
import { useUiStore } from "@/stores/use-ui-store";
import videoFrame from "@/assets/video-frame.jpg";
import { formatTime } from "@/screens/ads/constants";
import { MarkersPanel } from "@/screens/ads/components/MarkersPanel";
import { Overlays } from "@/screens/ads/components/Overlays";
import { PlayerPanel } from "@/screens/ads/components/PlayerPanel";
import { TimelinePanel } from "@/screens/ads/components/TimelinePanel";
import type { LibraryAd, Marker, TimelineAdMap, TimelineMarkerPreview, TimelineRenderMarker } from "@/screens/ads/types";
import type { AdMarker, AdsEditorView, PlaybackPlan, TimelineHistoryEntry, TimelineSnapshotState } from "@/types/domain";

const MAX_EDITOR_HISTORY_ENTRIES = 5;

type EditorHistoryState = {
  markers: AdMarker[];
  preferredAdSelections: Record<string, string>;
  activeMarkerId: string | null;
};

type EditorDraftState = EditorHistoryState & {
  undoStack: EditorHistoryState[];
  redoStack: EditorHistoryState[];
};

const cloneMarker = (marker: AdMarker): AdMarker => ({
  ...marker,
  ...(marker.abAdIds ? { abAdIds: [...marker.abAdIds] } : {}),
});

const cloneMarkers = (markers: AdMarker[]) => markers.map(cloneMarker);

const normalizePreferredAdSelections = (
  preferredAdSelections?: Record<string, string> | null,
) => ({ ...(preferredAdSelections ?? {}) });

const sortMarkers = (markers: AdMarker[]) =>
  cloneMarkers(markers).sort(
    (left, right) => left.timeMs - right.timeMs || left.id.localeCompare(right.id),
  );

const normalizeActiveMarkerId = (
  activeMarkerId: string | null | undefined,
  markers: AdMarker[],
) =>
  activeMarkerId && markers.some((marker) => marker.id === activeMarkerId)
    ? activeMarkerId
    : null;

const capHistoryStack = (entries: EditorHistoryState[]) =>
  entries.slice(-MAX_EDITOR_HISTORY_ENTRIES);

const prunePreferredAdSelections = (
  preferredAdSelections: Record<string, string>,
  markers: AdMarker[],
) => {
  const markerIds = new Set(markers.map((marker) => marker.id));
  return Object.fromEntries(
    Object.entries(preferredAdSelections).filter(([markerId]) => markerIds.has(markerId)),
  );
};

const cloneHistoryEntry = (entry: EditorHistoryState): EditorHistoryState => ({
  markers: sortMarkers(entry.markers),
  preferredAdSelections: normalizePreferredAdSelections(
    entry.preferredAdSelections,
  ),
  activeMarkerId: normalizeActiveMarkerId(entry.activeMarkerId, entry.markers),
});

const normalizeHistoryEntry = (
  entry?: TimelineHistoryEntry | null,
): EditorHistoryState =>
  cloneHistoryEntry({
    markers: entry?.markers ?? [],
    preferredAdSelections: normalizePreferredAdSelections(
      entry?.preferredAdSelections,
    ),
    activeMarkerId: entry?.activeMarkerId ?? null,
  });

const normalizeHistoryStack = (stack?: TimelineHistoryEntry[] | null) =>
  capHistoryStack((stack ?? []).map(normalizeHistoryEntry));

const buildEditorDraftState = ({
  markers,
  preferredAdSelections,
  activeMarkerId,
  undoStack,
  redoStack,
}: {
  markers: AdMarker[];
  preferredAdSelections?: Record<string, string> | null;
  activeMarkerId?: string | null;
  undoStack?: EditorHistoryState[];
  redoStack?: EditorHistoryState[];
}): EditorDraftState => {
  const sortedMarkers = sortMarkers(markers);
  const nextPreferredAdSelections = prunePreferredAdSelections(
    normalizePreferredAdSelections(preferredAdSelections),
    sortedMarkers,
  );

  return {
    markers: sortedMarkers,
    preferredAdSelections: nextPreferredAdSelections,
    activeMarkerId: normalizeActiveMarkerId(activeMarkerId, sortedMarkers),
    undoStack: capHistoryStack((undoStack ?? []).map(cloneHistoryEntry)),
    redoStack: capHistoryStack((redoStack ?? []).map(cloneHistoryEntry)),
  };
};

const withSerializedPreferredSelections = (
  preferredAdSelections: Record<string, string>,
) =>
  Object.keys(preferredAdSelections).length > 0
    ? { preferredAdSelections: normalizePreferredAdSelections(preferredAdSelections) }
    : {};

const serializeHistoryEntry = (
  entry: EditorHistoryState,
): TimelineHistoryEntry => ({
  markers: cloneMarkers(entry.markers),
  ...withSerializedPreferredSelections(entry.preferredAdSelections),
  ...(entry.activeMarkerId ? { activeMarkerId: entry.activeMarkerId } : {}),
});

const serializeDraftState = (
  draftState: EditorDraftState,
): TimelineSnapshotState => ({
  markers: cloneMarkers(draftState.markers),
  ...withSerializedPreferredSelections(draftState.preferredAdSelections),
  ...(draftState.undoStack.length > 0
    ? { undoStack: draftState.undoStack.map(serializeHistoryEntry) }
    : {}),
  ...(draftState.redoStack.length > 0
    ? { redoStack: draftState.redoStack.map(serializeHistoryEntry) }
    : {}),
});

const PUBLISHED_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const LIBRARY_AD_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "2-digit",
  year: "2-digit",
});

const formatPublishedDate = (publishedAt: string | null) => {
  if (!publishedAt) return "Unpublished";
  const parsedDate = new Date(publishedAt);
  if (Number.isNaN(parsedDate.getTime())) {
    return "Unpublished";
  }
  return PUBLISHED_DATE_FORMATTER.format(parsedDate);
};

const formatLibraryAdMeta = (createdAt: string, durationMs: number) => {
  const parsedDate = new Date(createdAt);
  const totalSeconds = Math.max(0, Math.floor(durationMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  const durationLabel = `${minutes}m ${seconds}s`;

  if (Number.isNaN(parsedDate.getTime())) {
    return durationLabel;
  }

  return `${LIBRARY_AD_DATE_FORMATTER.format(parsedDate)} • ${durationLabel}`;
};

const randomizeAbRanking = (adIds: string[]) => {
  if (adIds.length < 2) return [...adIds];
  return Math.random() < 0.5 ? [...adIds] : [adIds[1]!, adIds[0]!];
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
    showAbResults,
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
  const liveScrubRafRef = useRef<number | null>(null);
  const pendingLiveScrubTimeMsRef = useRef<number | null>(null);
  const isLiveScrubbingRef = useRef(false);
  const isPersistingEditorDraftRef = useRef(false);
  const [seekToken, setSeekToken] = useState(0);
  const [draftMarkers, setDraftMarkers] = useState<AdMarker[] | null>(null);
  const [markerPreview, setMarkerPreview] = useState<TimelineMarkerPreview | null>(null);
  const [draftPreferredAdSelections, setDraftPreferredAdSelections] = useState<Record<string, string>>({});
  const [editorUndoStack, setEditorUndoStack] = useState<EditorHistoryState[]>([]);
  const [editorRedoStack, setEditorRedoStack] = useState<EditorHistoryState[]>([]);
  const [abResultAdIds, setAbResultAdIds] = useState<string[]>([]);
  const [isLiveScrubbing, setIsLiveScrubbing] = useState(false);
  const [isPersistingEditorDraft, setIsPersistingEditorDraft] = useState(false);

  useEffect(() => {
    setSelectedEpisodeId(episodeId);
  }, [episodeId, setSelectedEpisodeId]);

  const invalidateEditorView = useCallback(
    () =>
      queryClient.invalidateQueries({
        queryKey: ["editor-view", selectedEpisodeId],
      }),
    [queryClient, selectedEpisodeId],
  );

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
  const serverMarkerRows = useMemo(() => editorView?.markers ?? [], [editorView?.markers]);
  const markerRows = draftMarkers ?? serverMarkerRows;
  const adRows = useMemo(() => editorView?.adAssets ?? [], [editorView?.adAssets]);
  const waveformData = editorView?.waveform ?? null;
  const playbackPlan = editorView?.playbackPlan ?? null;
  const session = editorView?.session ?? null;
  const sessionPreferredAdSelections = session?.draftState.preferredAdSelections;
  const sessionUndoStack = session?.draftState.undoStack;
  const sessionRedoStack = session?.draftState.redoStack;

  const handleCloseOverlays = useCallback(() => {
    setAbResultAdIds([]);
    resetMarkerFlow();
  }, [resetMarkerFlow]);

  const handleRestartAbTest = useCallback(() => {
    setAbResultAdIds([]);
    openAbPicker();
  }, [openAbPicker]);

  const applyEditorDraftState = useCallback(
    (nextState: EditorDraftState) => {
      setDraftMarkers(cloneMarkers(nextState.markers));
      setDraftPreferredAdSelections(
        normalizePreferredAdSelections(nextState.preferredAdSelections),
      );
      setEditorUndoStack(capHistoryStack(nextState.undoStack.map(cloneHistoryEntry)));
      setEditorRedoStack(capHistoryStack(nextState.redoStack.map(cloneHistoryEntry)));
      setActiveMarkerId(nextState.activeMarkerId);
    },
    [setActiveMarkerId],
  );

  const editorDraftState = useMemo(
    () =>
      buildEditorDraftState({
        markers: markerRows,
        preferredAdSelections: draftPreferredAdSelections,
        activeMarkerId,
        undoStack: editorUndoStack,
        redoStack: editorRedoStack,
      }),
    [
      activeMarkerId,
      draftPreferredAdSelections,
      editorRedoStack,
      editorUndoStack,
      markerRows,
    ],
  );

  const buildSessionPayloadFromState = useCallback(
    (
      state: EditorDraftState,
      overrides?: {
        playheadMs?: number;
        zoom?: number;
        timelineScale?: number;
      },
    ) => ({
      playheadMs:
        overrides?.playheadMs ?? Math.max(0, Math.floor(currentTimeMs)),
      zoom: overrides?.zoom ?? zoom,
      timelineScale: overrides?.timelineScale ?? timelineScale,
      draftState: serializeDraftState(state),
    }),
    [currentTimeMs, timelineScale, zoom],
  );

  const persistEditorDraftState = useCallback(
    async (
      nextState: EditorDraftState,
      options?: { onPersisted?: () => void },
    ) => {
      if (isPersistingEditorDraftRef.current) {
        return;
      }

      const previousState = editorDraftState;
      isPersistingEditorDraftRef.current = true;
      setIsPersistingEditorDraft(true);
      applyEditorDraftState(nextState);

      try {
        const persistedMarkers = await api.replaceMarkers(
          selectedEpisodeId,
          nextState.markers,
        );
        const persistedState = buildEditorDraftState({
          ...nextState,
          markers: persistedMarkers,
        });
        applyEditorDraftState(persistedState);

        const sessionPayload = buildSessionPayloadFromState(persistedState);

        try {
          await api.saveEditorSession(selectedEpisodeId, sessionPayload);
          lastSavedSessionSignatureRef.current = JSON.stringify(sessionPayload);
        } catch (sessionError) {
          console.error("[timeline-history] save-session-failed", {
            episodeId: selectedEpisodeId,
            message:
              sessionError instanceof Error
                ? sessionError.message
                : String(sessionError),
          });
        }

        void invalidateEditorView();
        options?.onPersisted?.();
      } catch (error) {
        applyEditorDraftState(previousState);
        console.error("[timeline-history] replace-markers-failed", {
          episodeId: selectedEpisodeId,
          message: error instanceof Error ? error.message : String(error),
        });
      } finally {
        isPersistingEditorDraftRef.current = false;
        setIsPersistingEditorDraft(false);
      }
    },
    [
      applyEditorDraftState,
      buildSessionPayloadFromState,
      editorDraftState,
      invalidateEditorView,
      selectedEpisodeId,
    ],
  );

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

  const effectivePlaybackPlan = useMemo<PlaybackPlan | null>(() => {
    if (!selectedVideo) {
      return basePlaybackPlan;
    }

    return buildPlaybackPlanForMarkers(
      selectedVideo,
      markerRows,
      adRows,
      draftPreferredAdSelections,
    );
  }, [adRows, basePlaybackPlan, draftPreferredAdSelections, markerRows, selectedVideo]);

  const previewMarkerSourceTimeById = useMemo(() => {
    if (!markerPreview || !effectivePlaybackPlan || !selectedVideo) {
      return null;
    }

    const previewLookupPlan = buildPlaybackPlanForMarkers(
      selectedVideo,
      markerRows.filter((marker) => marker.id !== markerPreview.markerId),
      adRows,
      draftPreferredAdSelections,
    );

    const compositionTimeMs =
      (markerPreview.resolvedStartPct / 100) *
      Math.max(effectivePlaybackPlan.composedDurationMs, 1);
    const previewSourceTimeMs = Math.floor(
      getSourceTimeFromCompositionTime(previewLookupPlan, compositionTimeMs),
    );

    console.log("[playback-plan] preview-source-map", {
      episodeId: selectedEpisodeId,
      markerId: markerPreview.markerId,
      rawStartPct: markerPreview.rawStartPct,
      previewCompositionTimeMs: compositionTimeMs,
      previewSourceTimeMs,
      lookupDurationMs: previewLookupPlan.composedDurationMs,
    });

    return {
      [markerPreview.markerId]: previewSourceTimeMs,
    };
  }, [
    adRows,
    effectivePlaybackPlan,
    markerPreview,
    markerRows,
    draftPreferredAdSelections,
    selectedEpisodeId,
    selectedVideo,
  ]);

  const previewPlaybackPlan = useMemo<PlaybackPlan | null>(() => {
    if (!selectedVideo) {
      return null;
    }

    if (!markerPreview) {
      return null;
    }

    const previewMarkerRows = markerRows.map((marker) =>
      previewMarkerSourceTimeById?.[marker.id] === undefined
        ? marker
        : {
            ...marker,
            timeMs: previewMarkerSourceTimeById[marker.id],
          },
    );

    return buildPlaybackPlanForMarkers(
      selectedVideo,
      previewMarkerRows,
      adRows,
      draftPreferredAdSelections,
    );
  }, [
    adRows,
    markerPreview,
    markerRows,
    draftPreferredAdSelections,
    previewMarkerSourceTimeById,
    selectedVideo,
  ]);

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

  const playbackSegmentByMarkerId = useMemo(
    () =>
      new Map(
        (effectivePlaybackPlan?.segments ?? [])
          .filter((segment) => segment.markerId)
          .map((segment) => [segment.markerId!, segment]),
      ),
    [effectivePlaybackPlan],
  );

  useEffect(() => {
    if (!markerPreview || !previewPlaybackPlan) {
      return;
    }

    const previewActiveSegment = getPlaybackSegmentAtTime(
      previewPlaybackPlan,
      currentTimeMs,
    );
    const baseActiveSegment = basePlaybackPlan
      ? getPlaybackSegmentAtTime(basePlaybackPlan, currentTimeMs)
      : null;

    console.log("[playback-plan] preview-active", {
      episodeId: selectedEpisodeId,
      markerId: markerPreview.markerId,
      rawStartPct: markerPreview.rawStartPct,
      composedDurationMs: previewPlaybackPlan.composedDurationMs,
      previewMarkerSourceTimeMs:
        previewMarkerSourceTimeById?.[markerPreview.markerId] ?? null,
      previewMarkerBaseCompositionMs:
        baseMarkerCompositionStartById[markerPreview.markerId] ?? null,
      previewMarkerEffectiveCompositionMs:
        markerCompositionStartById[markerPreview.markerId] ?? null,
      basePlanComposedDurationMs: basePlaybackPlan?.composedDurationMs ?? null,
      previewPlanComposedDurationMs: previewPlaybackPlan.composedDurationMs,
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
    markerCompositionStartById,
    markerPreview,
    previewMarkerSourceTimeById,
    previewPlaybackPlan,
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
    const initialEditorDraftState = buildEditorDraftState({
      markers:
        session?.draftState.markers.length
          ? session.draftState.markers
          : serverMarkerRows,
      preferredAdSelections: sessionPreferredAdSelections,
      activeMarkerId: null,
      undoStack: normalizeHistoryStack(sessionUndoStack),
      redoStack: normalizeHistoryStack(sessionRedoStack),
    });

    applyEditorDraftState(initialEditorDraftState);
    setAbResultAdIds([]);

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
    lastSavedSessionSignatureRef.current = JSON.stringify(
      buildSessionPayloadFromState(initialEditorDraftState, {
        playheadMs: initialTimeMs,
        zoom: initialZoom,
        timelineScale: initialTimelineScale,
      }),
    );
    hydratedEpisodeIdRef.current = selectedEpisodeId;
  }, [
    applyEditorDraftState,
    buildSessionPayloadFromState,
    editorView,
    hydratePlayback,
    hydrateTimeline,
    markerRows,
    effectivePlaybackPlan,
    serverMarkerRows,
    sessionRedoStack,
    sessionUndoStack,
    sessionPreferredAdSelections,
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

  const setPreviewCompositionTimeMs = useCallback(
    (nextTimeMs: number) => {
      const boundedTimeMs = Math.min(
        Math.max(nextTimeMs, 0),
        Math.max(durationMsForTimeline, 0),
      );
      setTimeMs(boundedTimeMs);
      if (durationMsForTimeline > 0) {
        setPlayhead((boundedTimeMs / durationMsForTimeline) * 100);
      }
      return boundedTimeMs;
    },
    [durationMsForTimeline, setPlayhead, setTimeMs],
  );

  const flushQueuedLiveScrubSeek = useCallback(() => {
    liveScrubRafRef.current = null;

    if (!isLiveScrubbingRef.current || pendingLiveScrubTimeMsRef.current === null) {
      return;
    }

    setSeekToken((token) => token + 1);
  }, []);

  const queueLiveScrubSeek = useCallback(
    (nextTimeMs: number) => {
      pendingLiveScrubTimeMsRef.current = setPreviewCompositionTimeMs(nextTimeMs);

      if (liveScrubRafRef.current !== null) {
        return pendingLiveScrubTimeMsRef.current;
      }

      liveScrubRafRef.current = window.requestAnimationFrame(flushQueuedLiveScrubSeek);
      return pendingLiveScrubTimeMsRef.current;
    },
    [flushQueuedLiveScrubSeek, setPreviewCompositionTimeMs],
  );

  const seekCompositionTimeMs = useCallback(
    (nextTimeMs: number) => {
      if (liveScrubRafRef.current !== null) {
        window.cancelAnimationFrame(liveScrubRafRef.current);
        liveScrubRafRef.current = null;
      }

      pendingLiveScrubTimeMsRef.current = setPreviewCompositionTimeMs(nextTimeMs);
      setSeekToken((token) => token + 1);
      return pendingLiveScrubTimeMsRef.current;
    },
    [setPreviewCompositionTimeMs],
  );

  const startLiveScrub = useCallback(
    (nextTimeMs: number) => {
      isLiveScrubbingRef.current = true;
      setIsLiveScrubbing(true);
      queueLiveScrubSeek(nextTimeMs);
    },
    [queueLiveScrubSeek],
  );

  const updateLiveScrub = useCallback(
    (nextTimeMs: number) => {
      if (!isLiveScrubbingRef.current) {
        startLiveScrub(nextTimeMs);
        return;
      }

      queueLiveScrubSeek(nextTimeMs);
    },
    [queueLiveScrubSeek, startLiveScrub],
  );

  const endLiveScrub = useCallback(
    (nextTimeMs: number) => {
      const boundedTimeMs = setPreviewCompositionTimeMs(nextTimeMs);

      if (liveScrubRafRef.current !== null) {
        window.cancelAnimationFrame(liveScrubRafRef.current);
        liveScrubRafRef.current = null;
      }

      pendingLiveScrubTimeMsRef.current = boundedTimeMs;
      isLiveScrubbingRef.current = false;
      setIsLiveScrubbing(false);
      setSeekToken((token) => token + 1);
    },
    [setPreviewCompositionTimeMs],
  );

  useEffect(() => {
    return () => {
      if (liveScrubRafRef.current !== null) {
        window.cancelAnimationFrame(liveScrubRafRef.current);
      }
    };
  }, []);

  const sessionPayload = useMemo(
    () => buildSessionPayloadFromState(editorDraftState),
    [buildSessionPayloadFromState, editorDraftState],
  );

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
        const compositionStartMs = markerCompositionStartById[marker.id] ?? marker.timeMs;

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
  }, [activeMarkerId, durationMsForTimeline, markerCompositionStartById, markerRows]);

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
        const compositionStartMs = markerCompositionStartById[marker.id] ?? marker.timeMs;
        const resolvedSegment = playbackSegmentByMarkerId.get(marker.id);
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
    durationMsForTimeline,
    markerCompositionStartById,
    markerRows,
    playbackSegmentByMarkerId,
  ]);

  const libraryAds = useMemo<LibraryAd[]>(() => {
    return adRows.map((ad) => ({
      id: ad.id,
      title: ad.title,
      meta: formatLibraryAdMeta(ad.createdAt, ad.durationMs),
      brand: ad.brand,
      series: ad.campaign,
      createdAt: ad.createdAt,
      creatorLabel: "Denis Loginoff",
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
  const currentHistoryEntry = useMemo(
    () => cloneHistoryEntry(editorDraftState),
    [editorDraftState],
  );

  const buildCommittedEditorState = useCallback(
    ({
      markers,
      preferredAdSelections,
      activeMarkerId,
    }: {
      markers: AdMarker[];
      preferredAdSelections?: Record<string, string>;
      activeMarkerId?: string | null;
    }) =>
      buildEditorDraftState({
        markers,
        preferredAdSelections,
        activeMarkerId,
        undoStack: [...editorDraftState.undoStack, currentHistoryEntry],
        redoStack: [],
      }),
    [currentHistoryEntry, editorDraftState.undoStack],
  );

  const handleMarkerCommit = useCallback(
    (updates: Array<{ id: string; startPct: number }>) => {
      if (
        !selectedVideo ||
        !basePlaybackPlan ||
        isPersistingEditorDraftRef.current
      ) {
        return;
      }

      const compositionUpdates = updates.map((update) => ({
        id: update.id,
        compositionStartMs: (update.startPct / 100) * durationMsForTimeline,
      }));
      const payload = resolveMarkerCompositionStartsToSourceTimes({
        mainAsset: selectedVideo,
        markers: markerRows,
        adAssets: adRows,
        playbackPlan: basePlaybackPlan,
        preferredAdSelections: draftPreferredAdSelections,
        updates: compositionUpdates,
      });

      console.log("[playback-plan] marker-batch-commit", {
        durationMsForTimeline,
        compositionUpdates,
        payload,
      });

      const payloadById = new Map(
        payload.map((entry) => [entry.id, entry.timeMs]),
      );
      const nextMarkers = markerRows.map((marker) =>
        payloadById.has(marker.id)
          ? {
              ...marker,
              timeMs: payloadById.get(marker.id) ?? marker.timeMs,
            }
          : marker,
      );

      void persistEditorDraftState(
        buildCommittedEditorState({
          markers: nextMarkers,
          preferredAdSelections: draftPreferredAdSelections,
          activeMarkerId,
        }),
      );
    },
    [
      activeMarkerId,
      adRows,
      basePlaybackPlan,
      buildCommittedEditorState,
      draftPreferredAdSelections,
      durationMsForTimeline,
      markerRows,
      persistEditorDraftState,
      selectedVideo,
    ],
  );

  const handleDeleteMarker = useCallback(
    (id: string) => {
      if (isPersistingEditorDraftRef.current) {
        return;
      }

      const nextMarkers = markerRows.filter((marker) => marker.id !== id);
      const nextPreferredAdSelections = prunePreferredAdSelections(
        draftPreferredAdSelections,
        nextMarkers,
      );

      void persistEditorDraftState(
        buildCommittedEditorState({
          markers: nextMarkers,
          preferredAdSelections: nextPreferredAdSelections,
          activeMarkerId: activeMarkerId === id ? null : activeMarkerId,
        }),
      );
    },
    [
      activeMarkerId,
      buildCommittedEditorState,
      draftPreferredAdSelections,
      markerRows,
      persistEditorDraftState,
    ],
  );

  const persistMarkerWithPayload = useCallback(
    (
      kind: "auto" | "static" | "a_b",
      options?: { staticAdId?: string; abAdIds?: string[] },
      preferredAdSelectionId?: string | null,
    ) => {
      if (isPersistingEditorDraftRef.current) {
        return;
      }

      const compositionTimeMs = pendingMarkerTimeMs ?? currentTimeMs;
      const nextTimeMs = Math.max(
        0,
        Math.floor(mapCompositionMsToSourceMs(compositionTimeMs)),
      );
      const nextMarkerId = editingMarkerId ?? `m_${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const nextPreferredAdSelections = {
        ...draftPreferredAdSelections,
      };

      if (kind === "a_b") {
        const preferredSelection =
          preferredAdSelectionId ?? options?.abAdIds?.[0] ?? null;
        if (preferredSelection) {
          nextPreferredAdSelections[nextMarkerId] = preferredSelection;
        } else {
          delete nextPreferredAdSelections[nextMarkerId];
        }
      } else {
        delete nextPreferredAdSelections[nextMarkerId];
      }

      const nextMarker: AdMarker = {
        id: nextMarkerId,
        episodeId: selectedEpisodeId,
        kind,
        timeMs: nextTimeMs,
        staticAdId: kind === "static" ? options?.staticAdId : undefined,
        abAdIds: kind === "a_b" ? options?.abAdIds ?? [] : undefined,
        autoPoolTag: kind === "auto" ? "default" : undefined,
        createdAt:
          markerRows.find((marker) => marker.id === nextMarkerId)?.createdAt ?? now,
        updatedAt: now,
      };

      const nextMarkers = editingMarkerId
        ? markerRows.map((marker) =>
            marker.id === editingMarkerId ? nextMarker : marker,
          )
        : [...markerRows, nextMarker];

      void persistEditorDraftState(
        buildCommittedEditorState({
          markers: nextMarkers,
          preferredAdSelections: nextPreferredAdSelections,
          activeMarkerId: nextMarkerId,
        }),
        { onPersisted: handleCloseOverlays },
      );
    },
    [
      buildCommittedEditorState,
      currentTimeMs,
      draftPreferredAdSelections,
      editingMarkerId,
      handleCloseOverlays,
      mapCompositionMsToSourceMs,
      markerRows,
      pendingMarkerTimeMs,
      persistEditorDraftState,
      selectedEpisodeId,
    ],
  );

  const handleUndo = useCallback(() => {
    if (
      isPersistingEditorDraftRef.current ||
      editorDraftState.undoStack.length === 0
    ) {
      return;
    }

    const previousEntry =
      editorDraftState.undoStack[editorDraftState.undoStack.length - 1];
    if (!previousEntry) {
      return;
    }

    void persistEditorDraftState(
      buildEditorDraftState({
        ...previousEntry,
        undoStack: editorDraftState.undoStack.slice(0, -1),
        redoStack: [...editorDraftState.redoStack, currentHistoryEntry],
      }),
    );
  }, [editorDraftState, currentHistoryEntry, persistEditorDraftState]);

  const handleRedo = useCallback(() => {
    if (
      isPersistingEditorDraftRef.current ||
      editorDraftState.redoStack.length === 0
    ) {
      return;
    }

    const nextEntry =
      editorDraftState.redoStack[editorDraftState.redoStack.length - 1];
    if (!nextEntry) {
      return;
    }

    void persistEditorDraftState(
      buildEditorDraftState({
        ...nextEntry,
        undoStack: [...editorDraftState.undoStack, currentHistoryEntry],
        redoStack: editorDraftState.redoStack.slice(0, -1),
      }),
    );
  }, [editorDraftState, currentHistoryEntry, persistEditorDraftState]);

  const handleConfirmAbSelection = useCallback(() => {
    if (selectedAbAdIds.length < 2) return;
    const rankedAdIds = randomizeAbRanking(selectedAbAdIds.slice(0, 2));
    setAbResultAdIds(rankedAdIds);
    showAbResults(editingMarkerId ?? undefined);
  }, [editingMarkerId, selectedAbAdIds, showAbResults]);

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

  const handlePlayheadSeek = (pct: number) => {
    seekCompositionTimeMs((pct / 100) * durationMsForTimeline);
  };

  const handlePlayheadScrubStart = useCallback(
    (pct: number) => {
      startLiveScrub((pct / 100) * durationMsForTimeline);
    },
    [durationMsForTimeline, startLiveScrub],
  );

  const handlePlayheadScrubMove = useCallback(
    (pct: number) => {
      updateLiveScrub((pct / 100) * durationMsForTimeline);
    },
    [durationMsForTimeline, updateLiveScrub],
  );

  const handlePlayheadScrubEnd = useCallback(
    (pct: number) => {
      endLiveScrub((pct / 100) * durationMsForTimeline);
    },
    [durationMsForTimeline, endLiveScrub],
  );

  const handleMediaTimeUpdate = useCallback((mediaTimeMs: number) => {
    if (isLiveScrubbingRef.current) {
      return;
    }

    const nextCompositionTimeMs = activeSegment
      ? getCompositionTimeFromSegmentSourceTime(activeSegment, mediaTimeMs)
      : mediaTimeMs;

    if (pendingLiveScrubTimeMsRef.current !== null) {
      if (Math.abs(nextCompositionTimeMs - pendingLiveScrubTimeMsRef.current) > 60) {
        return;
      }

      pendingLiveScrubTimeMsRef.current = null;
    }

    if (!activeSegment) {
      setTimeMs(nextCompositionTimeMs);
      if (durationMsForTimeline > 0) {
        setPlayhead((nextCompositionTimeMs / durationMsForTimeline) * 100);
      }
      return;
    }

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
          onDelete={handleDeleteMarker}
          onEditMarker={handleEditMarker}
          onSelectMarker={setActiveMarkerId}
          onOpenCreateMarker={() => openCreateMarker(currentTimeMs)}
          onAutoPlace={() => persistMarkerWithPayload("auto", undefined, null)}
        />
        <PlayerPanel
          videoRef={videoRef}
          streamUrl={activeStreamUrl}
          segmentId={activeSegment?.id ?? null}
          statusLabel={playerStatusLabel}
          poster={activePoster}
          isPlaying={isPlaying}
          currentTimeMs={currentTimeMs}
          durationMs={durationMsForTimeline}
          mediaSourceTimeMs={activeSourceTimeMs}
          isScrubbing={isLiveScrubbing}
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
        undo={handleUndo}
        redo={handleRedo}
        canUndo={editorDraftState.undoStack.length > 0 && !isPersistingEditorDraft}
        canRedo={editorDraftState.redoStack.length > 0 && !isPersistingEditorDraft}
        playheadAlignmentToken={seekToken}
        playhead={playhead}
        onSeekToPct={handlePlayheadSeek}
        onPlayheadScrubStart={handlePlayheadScrubStart}
        onPlayheadScrubMove={handlePlayheadScrubMove}
        onPlayheadScrubEnd={handlePlayheadScrubEnd}
        mapCompositionMsToSourceMs={mapCompositionMsToSourceMs}
        onSelectMarker={setActiveMarkerId}
        adById={adById}
        onMarkerCommit={handleMarkerCommit}
        onMarkerPreviewChange={setMarkerPreview}
        renderedMarkers={renderedMarkers}
      />
      <Overlays
        overlay={overlay}
        libraryAds={libraryAds}
        selectedCount={selectedAbAdIds.length}
        selectedStaticAdId={selectedStaticAdId}
        selectedAbAdIds={selectedAbAdIds}
        abResultAdIds={abResultAdIds}
        editingMarkerId={editingMarkerId}
        onClose={handleCloseOverlays}
        pendingMarkerKind={pendingMarkerKind}
        onConfirmCreateMarkerKind={(kind) => {
          choosePendingMarkerKind(kind);
          if (kind === "auto") {
            persistMarkerWithPayload("auto", undefined, null);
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
          persistMarkerWithPayload("static", { staticAdId: selectedStaticAdId }, null);
        }}
        onConfirmAbSelection={handleConfirmAbSelection}
        onRestartAbTest={handleRestartAbTest}
        onConfirmAb={() => {
          if (abResultAdIds.length < 2) return;
          persistMarkerWithPayload("a_b", { abAdIds: abResultAdIds }, abResultAdIds[0] ?? null);
        }}
      />
    </div>
  );
}
