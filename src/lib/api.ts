import type {
  Ad,
  AdAsset,
  AdLibraryItem,
  AdVideoAssetLink,
  AdMarker,
  AdsEditorView,
  AssetLibraryItem,
  EditorSession,
  EpisodeLibraryItem,
  ExportJob,
  Podcast,
  PodcastEpisode,
  PodcastLibraryItem,
  Source,
  TimelineSnapshot,
  User,
  VideoAsset,
  WaveformData,
} from "@/types/domain";

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(`Request failed: ${response.status}`);
  }

  return response.json();
}

export const api = {
  getUsers: () => request<User[]>("/api/users"),
  getPodcasts: () => request<Podcast[]>("/api/podcasts"),
  getEpisodes: () => request<PodcastEpisode[]>("/api/episodes"),
  getEpisodeLibrary: () => request<EpisodeLibraryItem[]>("/api/library/episodes"),
  getEditorView: (episodeId: string, userId?: string) =>
    request<AdsEditorView>(
      `/api/editor/episodes/${episodeId}/view${userId ? `?userId=${userId}` : ""}`,
    ),
  getSources: () => request<Source[]>("/api/sources"),
  getAds: () => request<Ad[]>("/api/ads"),
  getAdLibrary: () => request<AdLibraryItem[]>("/api/library/ads"),
  getAdAssets: () => request<AdAsset[]>("/api/ad-assets"),
  getAssetLibrary: () => request<AssetLibraryItem[]>("/api/library/assets"),
  getPodcastLibrary: () => request<PodcastLibraryItem[]>("/api/library/podcasts"),
  getVideoAssets: () => request<VideoAsset[]>("/api/video-assets"),
  getVideoAsset: (assetId: string) =>
    request<VideoAsset>(`/api/video-assets/${assetId}`),
  createPodcast: (payload: {
    name: string;
    slug: string;
    description?: string | null;
    coverImageUrl?: string | null;
    ownerUserId?: string;
  }) =>
    request<Podcast>("/api/podcasts", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createEpisode: (payload: {
    podcastId?: string | null;
    title: string;
    description?: string | null;
    episodeNumber?: number | null;
    publishedAt?: string | null;
    thumbnailUrl?: string | null;
    durationMs?: number;
    status?: PodcastEpisode["status"];
    ownerUserId?: string;
    mainVideoAssetId: string;
  }) =>
    request<PodcastEpisode>("/api/episodes", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createAd: (payload: {
    sourceId: string;
    podcastId?: string | null;
    title: string;
    description?: string | null;
    brand: string;
    campaign: string;
    ownerUserId?: string;
    status?: Ad["status"];
  }) =>
    request<Ad>("/api/ads", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  attachAssetToAd: (
    adId: string,
    payload: {
      videoAssetId: string;
      label?: string | null;
      isPrimary?: boolean;
      sortOrder?: number;
    },
  ) =>
    request<AdVideoAssetLink>(`/api/ads/${adId}/assets`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createDirectUpload: (payload: {
    kind: VideoAsset["kind"];
    title: string;
    description?: string | null;
    ownerUserId?: string;
    uploadedByUserId?: string;
    maxDurationSeconds?: number;
    metadata?: Record<string, unknown>;
  }) =>
    request<{ asset: VideoAsset; uploadUrl: string }>("/api/video-assets", {
      method: "POST",
      body: JSON.stringify({ action: "direct-upload", ...payload }),
    }),
  importVideoFromUrl: (payload: {
    kind: VideoAsset["kind"];
    title: string;
    description?: string | null;
    sourceUrl: string;
    ownerUserId?: string;
    uploadedByUserId?: string;
    metadata?: Record<string, unknown>;
  }) =>
    request<VideoAsset>("/api/video-assets", {
      method: "POST",
      body: JSON.stringify({ action: "import-url", ...payload }),
    }),
  syncVideoAsset: (assetId: string, includeDownload = false) =>
    request<VideoAsset>(`/api/video-assets/${assetId}`, {
      method: "POST",
      body: JSON.stringify({ action: "sync", includeDownload }),
    }),
  generateWaveform: (assetId: string) =>
    request<WaveformData>(`/api/video-assets/${assetId}/waveform`, {
      method: "POST",
    }),
  getWaveform: (assetId: string) =>
    request<WaveformData>(`/api/video-assets/${assetId}/waveform`),
  createClip: (
    assetId: string,
    payload: {
      label?: string | null;
      startMs: number;
      endMs: number;
      adId?: string | null;
      createdByUserId?: string;
      createProviderClip?: boolean;
      kind?: VideoAsset["kind"];
    },
  ) =>
    request<{ clip: unknown; asset: VideoAsset | null }>(
      `/api/video-assets/${assetId}/clips`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),
  getMarkers: (episodeId: string) =>
    request<AdMarker[]>(`/api/ad-markers?episodeId=${episodeId}`),
  createMarker: (payload: Omit<AdMarker, "id">) =>
    request<AdMarker>("/api/ad-markers", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  replaceMarkers: (episodeId: string, markers: AdMarker[]) =>
    request<AdMarker[]>("/api/ad-markers", {
      method: "PUT",
      body: JSON.stringify({ episodeId, markers }),
    }),
  updateMarkersBatch: (updates: Array<{ id: string; timeMs: number }>) =>
    request<AdMarker[]>("/api/ad-markers", {
      method: "PATCH",
      body: JSON.stringify({ updates }),
    }),
  updateMarker: (id: string, payload: Partial<AdMarker>) =>
    request<AdMarker>(`/api/ad-markers/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteMarker: (id: string) =>
    request<{ ok: boolean }>(`/api/ad-markers/${id}`, {
      method: "DELETE",
    }),
  getEditorSession: (episodeId: string, userId?: string) =>
    request<EditorSession | null>(
      `/api/editor/episodes/${episodeId}/session${userId ? `?userId=${userId}` : ""}`,
    ),
  saveEditorSession: (
    episodeId: string,
    payload: {
      userId?: string;
      playheadMs: number;
      zoom: number;
      timelineScale: number;
      draftState: EditorSession["draftState"];
    },
  ) =>
    request<EditorSession>(`/api/editor/episodes/${episodeId}/session`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }),
  getSnapshots: (episodeId: string) =>
    request<{ latest: TimelineSnapshot | null; snapshots: TimelineSnapshot[] }>(
      `/api/editor/episodes/${episodeId}/snapshots`,
    ),
  createSnapshot: (
    episodeId: string,
    payload?: { userId?: string; state?: TimelineSnapshot["state"] },
  ) =>
    request<TimelineSnapshot>(`/api/editor/episodes/${episodeId}/snapshots`, {
      method: "POST",
      body: JSON.stringify(payload ?? {}),
    }),
  getExportJobs: (episodeId?: string) =>
    request<ExportJob[]>(
      `/api/export-jobs${episodeId ? `?episodeId=${episodeId}` : ""}`,
    ),
  createExportJob: (payload: {
    episodeId: string;
    snapshotId: string;
    runNow?: boolean;
  }) =>
    request<ExportJob>("/api/export-jobs", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getExportJob: (jobId: string) =>
    request<ExportJob>(`/api/export-jobs/${jobId}`),
  runExportJob: (jobId: string) =>
    request<ExportJob>(`/api/export-jobs/${jobId}`, { method: "POST" }),
  logUploadDiagnostics: (payload: {
    status: number;
    statusText: string;
    responseText: string;
    fileName: string;
    fileSize: number;
    fileType: string;
    uploadUrl: string;
    target: string;
  }) =>
    request<{ ok: boolean }>("/api/upload-diagnostics", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
