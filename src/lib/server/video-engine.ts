import type {
  AdsEditorView,
  PlaybackPlan,
  ExportJob,
  TimelineSnapshot,
  TimelineSnapshotState,
} from "@/types/domain";
import { buildPlaybackPlanForMarkers } from "@/lib/playback-plan";
import type { DataStore } from "./data-store";
import type { VideoProvider } from "./video-provider";

export interface VideoEngine {
  getEditorView(episodeId: string, userId: string): Promise<AdsEditorView>;
  commitSnapshot(episodeId: string, userId: string): Promise<TimelineSnapshot>;
  createExportJob(episodeId: string, snapshotId: string): Promise<ExportJob>;
  runExportJob(jobId: string): Promise<ExportJob>;
}

export class CloudflareVideoEngine implements VideoEngine {
  constructor(
    private readonly dataStore: DataStore,
    private readonly videoProvider: VideoProvider,
  ) {}

  async getEditorView(episodeId: string, userId: string) {
    const episode = await this.dataStore.getEpisodeById(episodeId);
    if (!episode) throw new Error(`Episode ${episodeId} not found`);

    const mainVideoAsset = await this.dataStore.getVideoAssetById(episode.mainVideoAssetId);
    if (!mainVideoAsset) throw new Error(`Main video asset ${episode.mainVideoAssetId} not found`);

    const [adAssets, markers, latestSnapshot, waveform, session] = await Promise.all([
      this.dataStore.getAdAssets(),
      this.dataStore.getAdMarkers(episodeId),
      this.dataStore.getLatestSnapshot(episodeId),
      this.dataStore.getWaveform(mainVideoAsset.id),
      this.dataStore.getEditorSession(episodeId, userId),
    ]);
    const markerState: TimelineSnapshotState = {
      markers,
      preferredAdSelections: session?.draftState.preferredAdSelections,
    };
    const playbackPlan: PlaybackPlan = buildPlaybackPlanForMarkers(
      mainVideoAsset,
      markers,
      adAssets,
      markerState.preferredAdSelections,
    );

    return { episode, mainVideoAsset, adAssets, markers, waveform, playbackPlan, session, latestSnapshot };
  }

  async commitSnapshot(episodeId: string, userId: string) {
    const markers = await this.dataStore.getAdMarkers(episodeId);
    const session = await this.dataStore.getEditorSession(episodeId, userId);
    return this.dataStore.createTimelineSnapshot({
      episodeId,
      userId,
      state: {
        markers,
        playheadMs: session?.playheadMs,
        zoom: session?.zoom,
        timelineScale: session?.timelineScale,
        preferredAdSelections: session?.draftState.preferredAdSelections,
      },
    });
  }

  async createExportJob(episodeId: string, snapshotId: string) {
    const view = await this.dataStore.createVideoView({
      episodeId,
      snapshotId,
      outputVideoAssetId: null,
      manifestUrl: null,
      status: "draft",
    });
    return this.dataStore.createExportJob({
      episodeId,
      snapshotId,
      viewId: view.id,
      status: "queued",
    });
  }

  // Export execution requires a Cloudflare Container with FFmpeg for video
  // stitching. The job is marked as failed with a clear message so the UI
  // can surface it. When a Container worker is deployed, this method will
  // dispatch the stitching workload there.
  async runExportJob(jobId: string) {
    const job = await this.dataStore.getExportJobById(jobId);
    if (!job) throw new Error(`Export job ${jobId} not found`);

    if (job.viewId) {
      await this.dataStore.updateVideoView(job.viewId, {
        status: "failed",
        updatedAt: new Date().toISOString(),
      });
    }

    return this.dataStore.updateExportJob({
      id: job.id,
      status: "failed",
      error: "Export execution requires a Cloudflare Container with FFmpeg. Deploy a container worker to enable stitched exports.",
      log: "Export execution not yet implemented for the Workers runtime.",
      finishedAt: new Date().toISOString(),
    });
  }
}
