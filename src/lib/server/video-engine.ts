import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import type {
  AdAsset,
  ExportJob,
  PodcastEpisode,
  TimelineSnapshot,
  TimelineSnapshotState,
  VideoAsset,
} from "@/types/domain";
import { getExportDirectory } from "@/lib/server/env";
import type { DataStore } from "./data-store";
import type { VideoProvider } from "./video-provider";

export type EditorView = {
  episode: PodcastEpisode;
  mainVideoAsset: VideoAsset;
  adAssets: AdAsset[];
  markers: TimelineSnapshotState["markers"];
  latestSnapshot: TimelineSnapshot | null;
};

export interface VideoEngine {
  getEditorView(episodeId: string): Promise<EditorView>;
  commitSnapshot(episodeId: string, userId: string): Promise<TimelineSnapshot>;
  createExportJob(episodeId: string, snapshotId: string): Promise<ExportJob>;
  runExportJob(jobId: string): Promise<ExportJob>;
}

const execCommand = async (command: string, args: string[]) => {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
        return;
      }

      reject(new Error(`${command} exited with code ${code ?? "unknown"}`));
    });
    child.on("error", reject);
  });
};

const getPrimaryAdById = (adAssets: AdAsset[]) =>
  Object.fromEntries(adAssets.map((asset) => [asset.id, asset]));

const getResolvedAdForMarker = (
  state: TimelineSnapshotState,
  adAssets: AdAsset[],
  marker: TimelineSnapshotState["markers"][number],
) => {
  const byId = getPrimaryAdById(adAssets);

  if (marker.kind === "static" && marker.staticAdId) {
    return byId[marker.staticAdId] ?? null;
  }

  if (marker.kind === "a_b") {
    const preferred = state.preferredAdSelections?.[marker.id];
    if (preferred && byId[preferred]) return byId[preferred];
    const fallback = marker.abAdIds?.[0];
    return fallback ? byId[fallback] ?? null : null;
  }

  const preferred = state.preferredAdSelections?.[marker.id];
  if (preferred && byId[preferred]) return byId[preferred];

  return adAssets.find((asset) => asset.status === "active") ?? null;
};

const getRenderableSourceUrl = (asset: VideoAsset | AdAsset) =>
  asset.downloadUrl ?? asset.sourceUrl ?? asset.streamUrl ?? asset.playbackHlsUrl ?? null;

export class LocalVideoEngine implements VideoEngine {
  constructor(
    private readonly dataStore: DataStore,
    private readonly videoProvider: VideoProvider,
  ) {}

  async getEditorView(episodeId: string) {
    const episode = await this.dataStore.getEpisodeById(episodeId);
    if (!episode) {
      throw new Error(`Episode ${episodeId} not found`);
    }

    const mainVideoAsset = await this.dataStore.getVideoAssetById(
      episode.mainVideoAssetId,
    );
    if (!mainVideoAsset) {
      throw new Error(`Main video asset ${episode.mainVideoAssetId} not found`);
    }

    const [adAssets, markers, latestSnapshot] = await Promise.all([
      this.dataStore.getAdAssets(),
      this.dataStore.getAdMarkers(episodeId),
      this.dataStore.getLatestSnapshot(episodeId),
    ]);

    return {
      episode,
      mainVideoAsset,
      adAssets,
      markers,
      latestSnapshot,
    };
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

  async runExportJob(jobId: string) {
    const job = await this.dataStore.getExportJobById(jobId);
    if (!job) {
      throw new Error(`Export job ${jobId} not found`);
    }

    const snapshot = await this.dataStore.getSnapshotById(job.snapshotId);
    if (!snapshot) {
      throw new Error(`Snapshot ${job.snapshotId} not found`);
    }

    const episode = await this.dataStore.getEpisodeById(job.episodeId);
    if (!episode) {
      throw new Error(`Episode ${job.episodeId} not found`);
    }

    const mainAsset = await this.dataStore.getVideoAssetById(episode.mainVideoAssetId);
    if (!mainAsset) {
      throw new Error(`Main asset ${episode.mainVideoAssetId} not found`);
    }

    const adAssets = await this.dataStore.getAdAssets();
    const workDir = path.join(getExportDirectory(), job.id);
    await fs.mkdir(workDir, { recursive: true });

    await this.dataStore.updateExportJob({
      id: job.id,
      status: "running",
      progressPct: 5,
      startedAt: new Date().toISOString(),
      log: "Preparing stitched export inputs",
    });

    try {
      const mainSource = getRenderableSourceUrl(mainAsset);
      if (!mainSource) {
        throw new Error(`Main asset ${mainAsset.id} does not have a renderable source URL`);
      }

      const segments: string[] = [];
      let cursorMs = 0;
      const sortedMarkers = snapshot.state.markers.slice().sort((a, b) => a.timeMs - b.timeMs);

      for (const [index, marker] of sortedMarkers.entries()) {
        const markerTimeMs = Math.max(cursorMs, marker.timeMs);
        if (markerTimeMs > cursorMs) {
          const episodeSegmentPath = path.join(workDir, `episode-${index}.mp4`);
          await execCommand("ffmpeg", [
            "-y",
            "-ss",
            `${cursorMs / 1000}`,
            "-t",
            `${Math.max(0, markerTimeMs - cursorMs) / 1000}`,
            "-i",
            mainSource,
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-c:a",
            "aac",
            "-movflags",
            "+faststart",
            episodeSegmentPath,
          ]);
          segments.push(episodeSegmentPath);
        }

        const adAsset = getResolvedAdForMarker(snapshot.state, adAssets, marker);
        const adSource = adAsset ? getRenderableSourceUrl(adAsset) : null;
        if (adAsset && adSource) {
          const adSegmentPath = path.join(workDir, `ad-${index}.mp4`);
          await execCommand("ffmpeg", [
            "-y",
            "-i",
            adSource,
            "-c:v",
            "libx264",
            "-preset",
            "veryfast",
            "-c:a",
            "aac",
            "-movflags",
            "+faststart",
            adSegmentPath,
          ]);
          segments.push(adSegmentPath);
        }

        cursorMs = markerTimeMs;
      }

      if (cursorMs < mainAsset.durationMs) {
        const tailPath = path.join(workDir, "episode-tail.mp4");
        await execCommand("ffmpeg", [
          "-y",
          "-ss",
          `${cursorMs / 1000}`,
          "-t",
          `${Math.max(0, mainAsset.durationMs - cursorMs) / 1000}`,
          "-i",
          mainSource,
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-c:a",
          "aac",
          "-movflags",
          "+faststart",
          tailPath,
        ]);
        segments.push(tailPath);
      }

      const concatFilePath = path.join(workDir, "concat.txt");
      await fs.writeFile(
        concatFilePath,
        segments.map((segment) => `file '${segment.replace(/'/g, "'\\''")}'`).join("\n"),
        "utf8",
      );

      const outputFilePath = path.join(workDir, "stitched-export.mp4");
      await execCommand("ffmpeg", [
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        concatFilePath,
        "-c",
        "copy",
        outputFilePath,
      ]);

      await this.dataStore.updateExportJob({
        id: job.id,
        progressPct: 80,
        log: "Uploading stitched export to the configured video provider",
      });

      const uploaded = await this.videoProvider.uploadFile({
        title: `${episode.title} stitched export.mp4`,
        filePath: outputFilePath,
        creatorId: episode.ownerUserId,
        metadata: {
          exportJobId: job.id,
          snapshotId: snapshot.id,
        },
      });

      const assetId = `export_${randomUUID()}`;
      const outputAsset = await this.dataStore.createVideoAsset({
        id: assetId,
        kind: "stitched_export",
        title: `${episode.title} stitched export`,
        description: `Generated from snapshot ${snapshot.version}`,
        sourceUrl: null,
        durationMs: uploaded.durationMs,
        ownerUserId: episode.ownerUserId,
        uploadedByUserId: episode.ownerUserId,
        provider: this.videoProvider.kind,
        providerAssetId: uploaded.providerAssetId,
        ingestStatus: uploaded.ingestStatus,
        playbackHlsUrl: uploaded.playbackHlsUrl,
        playbackDashUrl: uploaded.playbackDashUrl,
        downloadUrl: uploaded.downloadUrl,
        previewUrl: uploaded.previewUrl,
        thumbnailUrl: uploaded.thumbnailUrl ?? "/window.svg",
        metadata: uploaded.metadata,
        createdAt: new Date().toISOString(),
      });

      if (job.viewId) {
        await this.dataStore.updateVideoView(job.viewId, {
          outputVideoAssetId: outputAsset.id,
          manifestUrl: outputAsset.playbackHlsUrl,
          status: "ready",
          updatedAt: new Date().toISOString(),
        });
      }

      const completed = await this.dataStore.updateExportJob({
        id: job.id,
        status: "completed",
        progressPct: 100,
        log: `Uploaded stitched export as provider asset ${uploaded.providerAssetId}`,
        finishedAt: new Date().toISOString(),
      });

      if (!completed) {
        throw new Error(`Failed to complete export job ${job.id}`);
      }

      return completed;
    } catch (error) {
      if (job.viewId) {
        await this.dataStore.updateVideoView(job.viewId, {
          status: "failed",
          updatedAt: new Date().toISOString(),
        });
      }

      const failed = await this.dataStore.updateExportJob({
        id: job.id,
        status: "failed",
        error: error instanceof Error ? error.message : "Unknown export error",
        log: error instanceof Error ? error.stack ?? error.message : "Unknown export error",
        finishedAt: new Date().toISOString(),
      });

      if (!failed) {
        throw error;
      }

      return failed;
    }
  }
}
