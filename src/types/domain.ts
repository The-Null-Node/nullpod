export type MarkerKind = "auto" | "static" | "a_b";

export type UserRole = "admin" | "editor";

export type User = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
};

export type Source = {
  id: string;
  name: string;
  description: string | null;
  createdAt: string;
};

export type Podcast = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  coverImageUrl: string | null;
  ownerUserId: string;
  createdAt: string;
};

export type AssetKind = "podcast" | "ad" | "clip" | "stitched_export";

export type VideoProviderKind = "cloudflare_stream" | "external_url";

export type VideoAssetIngestStatus =
  | "draft"
  | "uploading"
  | "processing"
  | "ready"
  | "error";

export type VideoAsset = {
  id: string;
  kind: AssetKind;
  title: string;
  description: string | null;
  sourceUrl: string | null;
  durationMs: number;
  streamUrl: string;
  playbackHlsUrl: string | null;
  playbackDashUrl: string | null;
  downloadUrl: string | null;
  previewUrl: string | null;
  thumbnailUrl: string;
  ownerUserId: string;
  uploadedByUserId: string;
  provider: VideoProviderKind;
  providerAssetId: string | null;
  ingestStatus: VideoAssetIngestStatus;
  metadata: Record<string, unknown> | null;
  createdAt: string;
};

export type Ad = {
  id: string;
  sourceId: string;
  podcastId: string | null;
  primaryVideoAssetId: string | null;
  title: string;
  description: string | null;
  brand: string;
  campaign: string;
  status: "active" | "paused";
  ownerUserId: string;
  createdAt: string;
};

export type AdVideoAssetLink = {
  id: string;
  adId: string;
  videoAssetId: string;
  label: string | null;
  isPrimary: boolean;
  sortOrder: number;
  createdAt: string;
};

export type AdAsset = {
  id: string;
  videoAssetId: string | null;
  sourceId: string;
  podcastId: string | null;
  type: "ad";
  title: string;
  description: string | null;
  brand: string;
  campaign: string;
  status: "active" | "paused";
  durationMs: number;
  sourceUrl: string | null;
  streamUrl: string;
  playbackHlsUrl: string | null;
  playbackDashUrl: string | null;
  downloadUrl: string | null;
  previewUrl: string | null;
  thumbnailUrl: string;
  ownerUserId: string;
  uploadedByUserId: string;
  provider: VideoProviderKind;
  providerAssetId: string | null;
  ingestStatus: VideoAssetIngestStatus;
  metadata: Record<string, unknown> | null;
  createdAt: string;
};

export type PodcastEpisode = {
  id: string;
  podcastId: string | null;
  title: string;
  description: string | null;
  episodeNumber: number | null;
  publishedAt: string | null;
  thumbnailUrl: string | null;
  durationMs: number;
  status: "draft" | "published";
  ownerUserId: string;
  mainVideoAssetId: string;
  createdAt?: string;
};

export type AdLibraryItem = {
  id: string;
  title: string;
  description: string | null;
  brand: string;
  campaign: string;
  status: "active" | "paused";
  podcast: Podcast | null;
  owner: User;
  source: Source | null;
  primaryAsset: VideoAsset | null;
  assetCount: number;
  createdAt: string;
};

export type EpisodeLibraryItem = {
  id: string;
  title: string;
  episodeNumber: number | null;
  publishedAt: string | null;
  durationMs: number;
  status: "draft" | "published";
  podcast: Podcast | null;
  owner: User;
  mainVideoAsset: VideoAsset | null;
  markerCount: number;
};

export type AssetLibraryItem = {
  id: string;
  title: string;
  kind: AssetKind;
  owner: User;
  uploadedBy: User;
  podcast: Podcast | null;
  linkedEpisode: PodcastEpisode | null;
  linkedAd: Ad | null;
  durationMs: number;
  ingestStatus: VideoAssetIngestStatus;
  thumbnailUrl: string;
  createdAt: string;
};

export type PodcastLibraryItem = {
  podcast: Podcast;
  owner: User;
  episodeCount: number;
  adCount: number;
  latestEpisode: PodcastEpisode | null;
};

export type AdMarker = {
  id: string;
  episodeId: string;
  kind: MarkerKind;
  timeMs: number;
  staticAdId?: string;
  abAdIds?: string[];
  autoPoolTag?: string;
  createdAt?: string;
  updatedAt?: string;
};

export type TimelineHistoryEntry = {
  markers: AdMarker[];
  preferredAdSelections?: Record<string, string>;
  activeMarkerId?: string | null;
};

export type WaveformData = {
  assetId: string;
  durationMs: number;
  samples: number[];
  samplesPerSecond: number;
};

export type PlaybackSegment = {
  id: string;
  kind: "episode" | "ad";
  assetId: string;
  assetTitle: string;
  providerAssetId: string | null;
  streamUrl: string;
  playbackHlsUrl: string | null;
  playbackDashUrl: string | null;
  compositionStartMs: number;
  compositionEndMs: number;
  sourceStartMs: number;
  sourceEndMs: number;
  markerId: string | null;
  markerTimeMs: number | null;
};

export type PlaybackPlan = {
  composedDurationMs: number;
  segments: PlaybackSegment[];
};

export type VideoClip = {
  id: string;
  sourceVideoAssetId: string;
  adId: string | null;
  label: string | null;
  startMs: number;
  endMs: number;
  providerClipAssetId: string | null;
  createdByUserId: string;
  createdAt: string;
};

export type TimelineSnapshotState = {
  markers: AdMarker[];
  playheadMs?: number;
  zoom?: number;
  timelineScale?: number;
  preferredAdSelections?: Record<string, string>;
  undoStack?: TimelineHistoryEntry[];
  redoStack?: TimelineHistoryEntry[];
};

export type TimelineSnapshot = {
  id: string;
  episodeId: string;
  version: number;
  state: TimelineSnapshotState;
  createdByUserId: string;
  createdAt: string;
};

export type EditorSession = {
  id: string;
  episodeId: string;
  userId: string;
  draftState: TimelineSnapshotState;
  playheadMs: number;
  zoom: number;
  timelineScale: number;
  updatedAt: string;
};

export type AdsEditorView = {
  episode: PodcastEpisode;
  mainVideoAsset: VideoAsset;
  adAssets: AdAsset[];
  markers: AdMarker[];
  waveform: WaveformData | null;
  playbackPlan: PlaybackPlan;
  session: EditorSession | null;
  latestSnapshot: TimelineSnapshot | null;
};

export type VideoViewStatus = "draft" | "rendering" | "ready" | "failed";

export type VideoView = {
  id: string;
  episodeId: string;
  snapshotId: string;
  outputVideoAssetId: string | null;
  status: VideoViewStatus;
  manifestUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type ExportJobStatus = "queued" | "running" | "completed" | "failed";

export type ExportJob = {
  id: string;
  episodeId: string;
  snapshotId: string;
  viewId: string | null;
  status: ExportJobStatus;
  progressPct: number;
  error: string | null;
  log: string | null;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
};
