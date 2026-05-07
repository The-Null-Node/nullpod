import type {
  Ad,
  AdAsset,
  AdMarker,
  EditorSession,
  ExportJob,
  PodcastEpisode,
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
  getEpisodes: () => request<PodcastEpisode[]>("/api/episodes"),
  getSources: () => request<Source[]>("/api/sources"),
  getAds: () => request<Ad[]>("/api/ads"),
  getAdAssets: () => request<AdAsset[]>("/api/ad-assets"),
  getVideoAssets: () => request<VideoAsset[]>("/api/video-assets"),
  getVideoAsset: (assetId: string) =>
    request<VideoAsset>(`/api/video-assets/${assetId}`),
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
    payload: Omit<EditorSession, "id" | "episodeId" | "updatedAt">,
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
};
