"use client";

import { useEffect, useMemo, useRef } from "react";
import { ArrowLeft } from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useTimelineStore } from "@/stores/use-timeline-store";
import { useUiStore } from "@/stores/use-ui-store";
import { usePlaybackStore } from "@/stores/use-playback-store";
import videoFrame from "@/assets/video-frame.jpg";
import adEightSleep2 from "@/assets/ad-eight-sleep-2.jpg";
import adBrilliant from "@/assets/ad-brilliant.jpg";
import adBrilliant2 from "@/assets/ad-brilliant-2.jpg";
import { formatTime } from "@/screens/ads/constants";
import { MarkersPanel } from "@/screens/ads/components/MarkersPanel";
import { PlayerPanel } from "@/screens/ads/components/PlayerPanel";
import { TimelinePanel } from "@/screens/ads/components/TimelinePanel";
import { Overlays } from "@/screens/ads/components/Overlays";
import type { LibraryAd, Marker, TimelineAdMap, TimelineRenderMarker } from "@/screens/ads/types";

const DEFAULT_WAVEFORM_SAMPLES_PER_SECOND = 3;

const createFallbackWaveformSamples = (count: number, seed = 1) => {
  const rand = (index: number) => {
    const x = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  return Array.from({ length: count }, (_, i) => {
    const smooth = Math.abs(Math.sin((i + seed) * 0.11)) * 0.58;
    const pulse = Math.abs(Math.cos((i + seed * 2) * 0.043)) * 0.26;
    const grain = rand(i) * 0.12;
    const spike = i % 17 === 0 ? 0.12 : 0;
    const amp = 0.06 + smooth + pulse + grain + spike;
    return Math.min(1, Math.max(0.08, amp));
  });
};

const hashAsset = (assetId: string) =>
  assetId.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) || 1;

const getMedianDurationMs = (durations: number[]) => {
  if (!durations.length) return 30_000;
  const sorted = [...durations].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 30_000;
};

const seedAds: LibraryAd[] = [
  {
    id: "1",
    title: "Eight Sleep Q4 Pod 3 - v1",
    meta: "13/03/24 • 3m 17s",
    brand: "Eight Sleep",
    series: "Pod 3",
    image: adEightSleep2.src,
  },
  {
    id: "2",
    title: "Eight Sleep Q4 Pod 3 - v2",
    meta: "13/03/24 • 3m 17s",
    brand: "Eight Sleep",
    series: "Pod 3",
    image: adEightSleep2.src,
    selected: true,
  },
  {
    id: "3",
    title: "Brilliant (maths & physics)",
    meta: "13/03/24 • 3m 17s",
    brand: "Brilliant",
    series: "Back to school '24",
    image: adBrilliant.src,
  },
  {
    id: "4",
    title: "Brilliant (biology)",
    meta: "13/03/24 • 3m 17s",
    brand: "Brilliant",
    series: "Biology",
    image: adBrilliant2.src,
  },
];

export default function Index() {
  const queryClient = useQueryClient();
  const {
    overlay,
    selectedEpisodeId,
    activeMarkerId,
    editingMarkerId,
    setActiveMarkerId,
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
  const { zoom, timelineScale, setZoom, undo, redo, playhead, setPlayhead } =
    useTimelineStore();
  const {
    currentTimeMs,
    durationMs,
    isPlaying,
    setTimeMs,
    setDurationMs,
    togglePlay,
    skipByMs,
  } = usePlaybackStore();

  const videoRef = useRef<HTMLVideoElement>(null);

  const { data: episodes = [] } = useQuery({
    queryKey: ["episodes"],
    queryFn: api.getEpisodes,
  });
  const { data: videoAssets = [] } = useQuery({
    queryKey: ["video-assets"],
    queryFn: api.getVideoAssets,
  });
  const { data: markerRows = [] } = useQuery({
    queryKey: ["markers", selectedEpisodeId],
    queryFn: () => api.getMarkers(selectedEpisodeId),
  });
  const { data: adRows = [] } = useQuery({
    queryKey: ["ad-assets"],
    queryFn: api.getAdAssets,
  });

  const selectedEpisode = useMemo(
    () => episodes.find((episode) => episode.id === selectedEpisodeId),
    [episodes, selectedEpisodeId],
  );
  const selectedVideo = useMemo(
    () =>
      videoAssets.find(
        (asset) => asset.id === selectedEpisode?.mainVideoAssetId,
      ),
    [videoAssets, selectedEpisode],
  );
  const { data: waveformData } = useQuery({
    queryKey: ["waveform", selectedVideo?.id],
    queryFn: () => api.getWaveform(selectedVideo!.id),
    enabled: !!selectedVideo?.id,
  });
  const durationMsForTimeline = selectedVideo?.durationMs ?? 1;
  const waveformSamplesPerSecond =
    waveformData?.samplesPerSecond ?? DEFAULT_WAVEFORM_SAMPLES_PER_SECOND;
  const waveformSamples = useMemo(() => {
    if (waveformData?.samples.length) return waveformData.samples;
    const durationSeconds = Math.max(1, Math.ceil(durationMsForTimeline / 1000));
    const count = durationSeconds * waveformSamplesPerSecond;
    return createFallbackWaveformSamples(
      count,
      hashAsset(selectedVideo?.id ?? "v_episode_1"),
    );
  }, [durationMsForTimeline, selectedVideo?.id, waveformData?.samples, waveformSamplesPerSecond]);

  const markers = useMemo<Marker[]>(() => {
    return [...markerRows]
      .sort((a, b) => a.timeMs - b.timeMs)
      .map((m) => ({
        id: m.id,
        time: formatTime(m.timeMs),
        kind: m.kind === "a_b" ? "A/B" : m.kind === "auto" ? "Auto" : "Static",
        color:
          m.kind === "a_b"
            ? "bg-tag-ab"
            : m.kind === "auto"
              ? "bg-tag-auto"
              : "bg-tag-static",
        position: (m.timeMs / durationMsForTimeline) * 100,
        isSelected: m.id === activeMarkerId,
      }));
  }, [activeMarkerId, durationMsForTimeline, markerRows]);

  const adById: TimelineAdMap = Object.fromEntries(
    adRows.map((ad) => [ad.id, ad]),
  );

  const timelineMarkers = useMemo<TimelineRenderMarker[]>(() => {
    const autoDurationMs = getMedianDurationMs(adRows.map((ad) => ad.durationMs));
    return [...markerRows]
      .sort((a, b) => a.timeMs - b.timeMs)
      .flatMap((marker): TimelineRenderMarker[] => {
        const startPct = (marker.timeMs / durationMsForTimeline) * 100;
        const timeLabel = formatTime(marker.timeMs);

        if (marker.kind === "auto") {
          return [{
            id: marker.id,
            kind: "auto" as const,
            timeMs: marker.timeMs,
            durationMs: autoDurationMs,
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
            timeMs: marker.timeMs,
            durationMs: staticAd.durationMs,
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
            timeMs: marker.timeMs,
            durationMs: abDurationMs,
            timeLabel,
            startPct,
            isSelected: marker.id === activeMarkerId,
            abAdIds: marker.abAdIds,
          }];
        }

        return [];
      });
  }, [activeMarkerId, adById, adRows, durationMsForTimeline, markerRows]);

  const libraryAds = useMemo<LibraryAd[]>(() => {
    if (!adRows.length) return seedAds;
    return adRows.map((a, idx) => ({
      id: a.id,
      title: a.title,
      meta: `${Math.floor(a.durationMs / 1000)}s`,
      brand: a.brand,
      series: a.campaign,
      image: a.thumbnailUrl,
      selected: idx === 0,
    }));
  }, [adRows]);

  const selectedCount = selectedAbAdIds.length;

  const renderedMarkers = useMemo(
    () => timelineMarkers.slice().sort((a, b) => a.startPct - b.startPct),
    [timelineMarkers],
  );

  const updateMarkersMutation = useMutation({
    mutationFn: (updates: Array<{ id: string; startPct: number }>) => {
      return api.updateMarkersBatch(
        updates.map((update) => ({
          id: update.id,
          timeMs: Math.floor((update.startPct / 100) * durationMsForTimeline),
        })),
      );
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["markers", selectedEpisodeId],
      }),
  });

  const deleteMarkerMutation = useMutation({
    mutationFn: (id: string) => api.deleteMarker(id),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["markers", selectedEpisodeId],
      }),
  });

  const persistMarkerWithPayload = (
    kind: "auto" | "static" | "a_b",
    options?: { staticAdId?: string; abAdIds?: string[] },
  ) => {
    const timeMs = pendingMarkerTimeMs ?? currentTimeMs;
    const payload = {
      episodeId: selectedEpisodeId,
      kind,
      timeMs: Math.max(0, Math.floor(timeMs)),
      staticAdId: options?.staticAdId,
      abAdIds: options?.abAdIds,
      autoPoolTag: kind === "auto" ? "default" : undefined,
    };
    const request = editingMarkerId
      ? api.updateMarker(editingMarkerId, payload)
      : api.createMarker(payload);

    void request
      .then((createdMarker) => {
        queryClient.invalidateQueries({
          queryKey: ["markers", selectedEpisodeId],
        });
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
    setPlayhead(pct);
    const nextTime = (pct / 100) * durationMsForTimeline;
    setTimeMs(nextTime);
    if (videoRef.current) videoRef.current.currentTime = nextTime / 1000;
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      )
        return;
      if (event.code !== "Space") return;
      event.preventDefault();
      togglePlay();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player) return;
    if (isPlaying) void player.play();
    else player.pause();
  }, [isPlaying]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player) return;
    const nextTime = currentTimeMs / 1000;
    if (Math.abs(player.currentTime - nextTime) > 0.25)
      player.currentTime = nextTime;
  }, [currentTimeMs]);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[var(--ads-page-max)] flex-col px-[var(--ads-page-px)] py-[var(--ads-page-py)]">
      <div className="mb-[var(--ads-gap-y)] flex items-center gap-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>Ads</span>
      </div>
      <h1 className="max-w-[var(--ads-title-w)] text-[length:var(--ads-title-size)] font-bold leading-[var(--ads-title-leading)] tracking-tight text-foreground">
        The Longevity Expert: The Truth About Ozempic, The Magic Weight Loss
        Drug &amp; The Link Between Milk &amp; Cancer!
      </h1>
      <p className="mt-[var(--ads-gap-y)] text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-muted-foreground">
        Episode 503 • 12 April 2024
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
          streamUrl={selectedVideo?.streamUrl}
          poster={videoFrame.src}
          isPlaying={isPlaying}
          durationMs={durationMs}
          setDurationMs={setDurationMs}
          setTimeMs={setTimeMs}
          setPlayhead={setPlayhead}
          skipByMs={skipByMs}
          togglePlay={togglePlay}
        />
      </div>

      <TimelinePanel
        currentTime={formatTime(currentTimeMs)}
        zoom={zoom}
        timelineScale={timelineScale}
        durationMs={durationMsForTimeline}
        waveformSamples={waveformSamples}
        waveformSamplesPerSecond={waveformSamplesPerSecond}
        setZoom={setZoom}
        undo={undo}
        redo={redo}
        playhead={playhead}
        setPlayhead={handlePlayheadChange}
        onSelectMarker={setActiveMarkerId}
        adById={adById}
        onMarkerCommit={(updates) => updateMarkersMutation.mutate(updates)}
        renderedMarkers={renderedMarkers}
      />
      <Overlays
        overlay={overlay}
        libraryAds={libraryAds}
        selectedCount={selectedCount}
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
