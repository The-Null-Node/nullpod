import type {
  Ad,
  AdAsset,
  AdVideoAssetLink,
  AdMarker,
  AdLibraryItem,
  AssetLibraryItem,
  EditorSession,
  EpisodeLibraryItem,
  ExportJob,
  Podcast,
  PodcastEpisode,
  PodcastLibraryItem,
  Source,
  UserRole,
  TimelineSnapshot,
  TimelineSnapshotState,
  User,
  VideoAsset,
  VideoClip,
  VideoView,
  WaveformData,
} from "@/types/domain";

export type CreateVideoAssetInput = Omit<VideoAsset, "streamUrl">;

export type UpdateVideoAssetInput = Partial<CreateVideoAssetInput> & {
  id: string;
};

export type SaveEditorSessionInput = {
  episodeId: string;
  userId: string;
  playheadMs: number;
  zoom: number;
  timelineScale: number;
  draftState: TimelineSnapshotState;
};

export type CreatePodcastInput = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  coverImageUrl?: string | null;
  ownerUserId: string;
  createdAt: string;
};

export type CreateEpisodeInput = {
  id: string;
  podcastId?: string | null;
  title: string;
  description?: string | null;
  episodeNumber?: number | null;
  publishedAt?: string | null;
  thumbnailUrl?: string | null;
  durationMs?: number;
  status?: PodcastEpisode["status"];
  ownerUserId: string;
  mainVideoAssetId: string;
  createdAt: string;
};

export type CreateAdInput = {
  id: string;
  sourceId: string;
  podcastId?: string | null;
  primaryVideoAssetId?: string | null;
  title: string;
  description?: string | null;
  brand: string;
  campaign: string;
  status?: Ad["status"];
  ownerUserId: string;
  createdAt: string;
};

export type CreateAdVideoAssetLinkInput = {
  adId: string;
  videoAssetId: string;
  label?: string | null;
  isPrimary?: boolean;
  sortOrder?: number;
};

export type CreateUserInput = {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
};

export type CreateSourceInput = {
  id: string;
  name: string;
  description?: string | null;
  createdAt: string;
};

export type CreateTimelineSnapshotInput = {
  episodeId: string;
  userId: string;
  state: TimelineSnapshotState;
};

export type CreateVideoViewInput = {
  episodeId: string;
  snapshotId: string;
  outputVideoAssetId?: string | null;
  manifestUrl?: string | null;
  status: VideoView["status"];
};

export type CreateExportJobInput = {
  episodeId: string;
  snapshotId: string;
  viewId?: string | null;
  status?: ExportJob["status"];
};

export type UpdateExportJobInput = Partial<
  Omit<ExportJob, "id" | "episodeId" | "snapshotId">
> & {
  id: string;
};

export interface DataStore {
  getCurrentUser(): Promise<User>;
  getUsers(): Promise<User[]>;
  createUser(input: CreateUserInput): Promise<User>;
  getSources(): Promise<Source[]>;
  createSource(input: CreateSourceInput): Promise<Source>;
  getPodcasts(): Promise<Podcast[]>;
  getPodcastById(id: string): Promise<Podcast | null>;
  createPodcast(input: CreatePodcastInput): Promise<Podcast>;
  getAds(): Promise<Ad[]>;
  createAd(input: CreateAdInput): Promise<Ad>;
  getAdAssets(): Promise<AdAsset[]>;
  listAdVideoAssetLinks(adId?: string): Promise<AdVideoAssetLink[]>;
  attachAssetToAd(
    input: CreateAdVideoAssetLinkInput,
  ): Promise<AdVideoAssetLink>;
  getEpisodes(): Promise<PodcastEpisode[]>;
  getEpisodeById(id: string): Promise<PodcastEpisode | null>;
  createEpisode(input: CreateEpisodeInput): Promise<PodcastEpisode>;
  getVideoAssets(): Promise<VideoAsset[]>;
  getVideoAssetById(id: string): Promise<VideoAsset | null>;
  createVideoAsset(input: CreateVideoAssetInput): Promise<VideoAsset>;
  updateVideoAsset(input: UpdateVideoAssetInput): Promise<VideoAsset | null>;
  getAdLibrary(): Promise<AdLibraryItem[]>;
  getEpisodeLibrary(): Promise<EpisodeLibraryItem[]>;
  getAssetLibrary(): Promise<AssetLibraryItem[]>;
  getPodcastLibrary(): Promise<PodcastLibraryItem[]>;
  getWaveform(assetId: string): Promise<WaveformData | null>;
  saveWaveform(input: WaveformData): Promise<WaveformData>;
  getAdMarkers(episodeId?: string): Promise<AdMarker[]>;
  createAdMarker(input: Omit<AdMarker, "id">): Promise<AdMarker>;
  replaceAdMarkers(episodeId: string, markers: AdMarker[]): Promise<AdMarker[]>;
  updateAdMarkers(
    updates: Array<{ id: string; timeMs: number }>,
  ): Promise<AdMarker[]>;
  updateAdMarker(
    id: string,
    input: Partial<AdMarker>,
  ): Promise<AdMarker | null>;
  deleteAdMarker(id: string): Promise<boolean>;
  createVideoClip(
    input: Omit<VideoClip, "id" | "createdAt">,
  ): Promise<VideoClip>;
  getEditorSession(
    episodeId: string,
    userId: string,
  ): Promise<EditorSession | null>;
  saveEditorSession(input: SaveEditorSessionInput): Promise<EditorSession>;
  getLatestSnapshot(episodeId: string): Promise<TimelineSnapshot | null>;
  getSnapshotById(id: string): Promise<TimelineSnapshot | null>;
  listTimelineSnapshots(episodeId: string): Promise<TimelineSnapshot[]>;
  createTimelineSnapshot(
    input: CreateTimelineSnapshotInput,
  ): Promise<TimelineSnapshot>;
  createVideoView(input: CreateVideoViewInput): Promise<VideoView>;
  updateVideoView(
    id: string,
    input: Partial<
      Omit<VideoView, "id" | "episodeId" | "snapshotId" | "createdAt">
    >,
  ): Promise<VideoView | null>;
  getVideoViewById(id: string): Promise<VideoView | null>;
  createExportJob(input: CreateExportJobInput): Promise<ExportJob>;
  updateExportJob(input: UpdateExportJobInput): Promise<ExportJob | null>;
  getExportJobById(id: string): Promise<ExportJob | null>;
  listExportJobs(episodeId?: string): Promise<ExportJob[]>;
}
