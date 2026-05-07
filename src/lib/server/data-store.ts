import type {
  Ad,
  AdAsset,
  AdMarker,
  EditorSession,
  ExportJob,
  PodcastEpisode,
  Source,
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

export type UpdateExportJobInput = Partial<Omit<ExportJob, "id" | "episodeId" | "snapshotId">> & {
  id: string;
};

export interface DataStore {
  getCurrentUser(): Promise<User>;
  getUsers(): Promise<User[]>;
  getSources(): Promise<Source[]>;
  getAds(): Promise<Ad[]>;
  getAdAssets(): Promise<AdAsset[]>;
  getEpisodes(): Promise<PodcastEpisode[]>;
  getEpisodeById(id: string): Promise<PodcastEpisode | null>;
  getVideoAssets(): Promise<VideoAsset[]>;
  getVideoAssetById(id: string): Promise<VideoAsset | null>;
  createVideoAsset(input: CreateVideoAssetInput): Promise<VideoAsset>;
  updateVideoAsset(input: UpdateVideoAssetInput): Promise<VideoAsset | null>;
  getWaveform(assetId: string): Promise<WaveformData | null>;
  saveWaveform(input: WaveformData): Promise<WaveformData>;
  getAdMarkers(episodeId?: string): Promise<AdMarker[]>;
  createAdMarker(input: Omit<AdMarker, "id">): Promise<AdMarker>;
  updateAdMarkers(updates: Array<{ id: string; timeMs: number }>): Promise<AdMarker[]>;
  updateAdMarker(id: string, input: Partial<AdMarker>): Promise<AdMarker | null>;
  deleteAdMarker(id: string): Promise<boolean>;
  createVideoClip(input: Omit<VideoClip, "id" | "createdAt">): Promise<VideoClip>;
  getEditorSession(episodeId: string, userId: string): Promise<EditorSession | null>;
  saveEditorSession(input: SaveEditorSessionInput): Promise<EditorSession>;
  getLatestSnapshot(episodeId: string): Promise<TimelineSnapshot | null>;
  getSnapshotById(id: string): Promise<TimelineSnapshot | null>;
  listTimelineSnapshots(episodeId: string): Promise<TimelineSnapshot[]>;
  createTimelineSnapshot(input: CreateTimelineSnapshotInput): Promise<TimelineSnapshot>;
  createVideoView(input: CreateVideoViewInput): Promise<VideoView>;
  updateVideoView(id: string, input: Partial<Omit<VideoView, "id" | "episodeId" | "snapshotId" | "createdAt">>): Promise<VideoView | null>;
  getVideoViewById(id: string): Promise<VideoView | null>;
  createExportJob(input: CreateExportJobInput): Promise<ExportJob>;
  updateExportJob(input: UpdateExportJobInput): Promise<ExportJob | null>;
  getExportJobById(id: string): Promise<ExportJob | null>;
  listExportJobs(episodeId?: string): Promise<ExportJob[]>;
}
