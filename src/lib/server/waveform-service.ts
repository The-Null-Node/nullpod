import { spawn } from "node:child_process";
import type { VideoAsset, WaveformData } from "@/types/domain";
import type { DataStore } from "./data-store";
import type { VideoProvider } from "./video-provider";

const WAVEFORM_SAMPLES_PER_SECOND = 3;
const PCM_SAMPLE_RATE = 1200;
const PCM_BYTES_PER_SAMPLE = 2;
const NO_AUDIO_ERRORS = ["matches no streams", "does not contain any stream"];

const inflightWaveforms = new Map<string, Promise<WaveformData>>();

type RenderableSource = {
  type: "downloadUrl" | "sourceUrl" | "playbackHlsUrl" | "streamUrl";
  url: string;
};

const getRenderableSource = (asset: VideoAsset): RenderableSource | null => {
  if (asset.downloadUrl) {
    return { type: "downloadUrl", url: asset.downloadUrl };
  }

  if (asset.sourceUrl) {
    return { type: "sourceUrl", url: asset.sourceUrl };
  }

  if (asset.playbackHlsUrl) {
    return { type: "playbackHlsUrl", url: asset.playbackHlsUrl };
  }

  if (asset.streamUrl) {
    return { type: "streamUrl", url: asset.streamUrl };
  }

  return null;
};

const createSilentWaveform = (durationMs: number) =>
  Array.from(
    {
      length: Math.max(
        1,
        Math.ceil((durationMs / 1000) * WAVEFORM_SAMPLES_PER_SECOND),
      ),
    },
    () => 0,
  );

const collectPcmAudio = async (sourceUrl: string) => {
  const stdoutChunks: Buffer[] = [];
  const stderrChunks: Buffer[] = [];

  return new Promise<Buffer>((resolve, reject) => {
    const child = spawn(
      "ffmpeg",
      [
        "-v",
        "error",
        "-nostdin",
        "-i",
        sourceUrl,
        "-map",
        "0:a:0?",
        "-vn",
        "-ac",
        "1",
        "-ar",
        `${PCM_SAMPLE_RATE}`,
        "-f",
        "s16le",
        "pipe:1",
      ],
      { stdio: ["ignore", "pipe", "pipe"] },
    );

    child.stdout.on("data", (chunk: Buffer) => {
      stdoutChunks.push(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderrChunks.push(chunk);
    });
    child.on("error", reject);
    child.on("close", (code) => {
      const stderr = Buffer.concat(stderrChunks).toString("utf8");
      if (code === 0) {
        resolve(Buffer.concat(stdoutChunks));
        return;
      }

      if (NO_AUDIO_ERRORS.some((message) => stderr.includes(message))) {
        resolve(Buffer.alloc(0));
        return;
      }

      reject(
        new Error(stderr || `ffmpeg exited with code ${code ?? "unknown"}`),
      );
    });
  });
};

const extractWaveformSamples = async (
  sourceUrl: string,
  durationMs: number,
) => {
  const pcm = await collectPcmAudio(sourceUrl);
  if (pcm.length < PCM_BYTES_PER_SAMPLE) {
    return createSilentWaveform(durationMs);
  }

  const samplesPerBucket = Math.max(
    1,
    Math.floor(PCM_SAMPLE_RATE / WAVEFORM_SAMPLES_PER_SECOND),
  );
  const values: number[] = [];

  for (
    let offset = 0;
    offset + PCM_BYTES_PER_SAMPLE <= pcm.length;
    offset += samplesPerBucket * PCM_BYTES_PER_SAMPLE
  ) {
    let maxAbs = 0;
    const bucketEnd = Math.min(
      pcm.length,
      offset + samplesPerBucket * PCM_BYTES_PER_SAMPLE,
    );

    for (
      let cursor = offset;
      cursor + PCM_BYTES_PER_SAMPLE <= bucketEnd;
      cursor += PCM_BYTES_PER_SAMPLE
    ) {
      const amplitude = Math.abs(pcm.readInt16LE(cursor)) / 32768;
      if (amplitude > maxAbs) {
        maxAbs = amplitude;
      }
    }

    values.push(Number(maxAbs.toFixed(4)));
  }

  const targetCount = Math.max(
    1,
    Math.ceil((durationMs / 1000) * WAVEFORM_SAMPLES_PER_SECOND),
  );
  if (values.length >= targetCount) {
    return values.slice(0, targetCount);
  }

  const tailValue = values[values.length - 1] ?? 0;
  return [
    ...values,
    ...Array.from({ length: targetCount - values.length }, () => tailValue),
  ];
};

export class LocalWaveformService {
  constructor(
    private readonly dataStore: DataStore,
    private readonly videoProvider: VideoProvider,
  ) {}

  async ensureWaveform(assetId: string) {
    const cached = await this.dataStore.getWaveform(assetId);
    if (cached) {
      console.log("[waveform] cache hit", {
        assetId,
        durationMs: cached.durationMs,
        sampleCount: cached.samples.length,
        samplesPerSecond: cached.samplesPerSecond,
      });
      return cached;
    }

    const inflight = inflightWaveforms.get(assetId);
    if (inflight) {
      return inflight;
    }

    const generation = this.generateWaveform(assetId).finally(() => {
      inflightWaveforms.delete(assetId);
    });
    inflightWaveforms.set(assetId, generation);
    return generation;
  }

  private async generateWaveform(assetId: string) {
    const asset = await this.dataStore.getVideoAssetById(assetId);
    if (!asset) {
      throw new Error(`Video asset ${assetId} not found`);
    }

    console.log("[waveform] generate:start", {
      assetId,
      provider: asset.provider,
      providerAssetId: asset.providerAssetId,
      ingestStatus: asset.ingestStatus,
    });

    const hydratedAsset = await this.ensureAnalysisAsset(asset);
    const source = getRenderableSource(hydratedAsset);

    if (!source) {
      throw new Error(
        `Video asset ${assetId} does not have a renderable source URL`,
      );
    }

    console.log("[waveform] generate:source", {
      assetId,
      sourceType: source.type,
      sourceUrl: source.url,
      durationMs: hydratedAsset.durationMs,
    });

    const durationMs = Math.max(1, hydratedAsset.durationMs);
    const samples = await extractWaveformSamples(source.url, durationMs);
    console.log("[waveform] generate:extracted", {
      assetId,
      durationMs,
      sampleCount: samples.length,
      samplesPerSecond: WAVEFORM_SAMPLES_PER_SECOND,
    });

    const saved = await this.dataStore.saveWaveform({
      assetId,
      durationMs,
      samples,
      samplesPerSecond: WAVEFORM_SAMPLES_PER_SECOND,
    });
    console.log("[waveform] generate:saved", {
      assetId,
      durationMs: saved.durationMs,
      sampleCount: saved.samples.length,
      samplesPerSecond: saved.samplesPerSecond,
    });

    return saved;
  }

  private async ensureAnalysisAsset(asset: VideoAsset) {
    if (!asset.providerAssetId || !this.videoProvider.isConfigured()) {
      console.log("[waveform] analysis:direct-source", {
        assetId: asset.id,
        provider: asset.provider,
        providerAssetId: asset.providerAssetId,
        providerConfigured: this.videoProvider.isConfigured(),
      });
      return asset;
    }

    console.log("[waveform] analysis:sync-provider", {
      assetId: asset.id,
      providerAssetId: asset.providerAssetId,
    });
    const synced = await this.videoProvider.getAsset(asset.providerAssetId);
    if (synced.ingestStatus !== "ready") {
      throw new Error(
        `Video asset ${asset.id} is still ${synced.ingestStatus}`,
      );
    }

    const downloadUrl =
      asset.downloadUrl ??
      (await this.videoProvider.ensureDownload(asset.providerAssetId));
    console.log("[waveform] analysis:download", {
      assetId: asset.id,
      providerAssetId: asset.providerAssetId,
      usedExistingDownload: Boolean(asset.downloadUrl),
      hasDownloadUrl: Boolean(downloadUrl),
    });
    const updated = await this.dataStore.updateVideoAsset({
      id: asset.id,
      durationMs: synced.durationMs || asset.durationMs,
      ingestStatus: synced.ingestStatus,
      playbackHlsUrl: synced.playbackHlsUrl,
      playbackDashUrl: synced.playbackDashUrl,
      previewUrl: synced.previewUrl,
      thumbnailUrl: synced.thumbnailUrl ?? asset.thumbnailUrl,
      downloadUrl,
      metadata: synced.metadata,
    });

    console.log("[waveform] analysis:updated-asset", {
      assetId: asset.id,
      providerAssetId: asset.providerAssetId,
      durationMs: updated?.durationMs ?? asset.durationMs,
      ingestStatus: updated?.ingestStatus ?? asset.ingestStatus,
      hasDownloadUrl: Boolean(updated?.downloadUrl ?? downloadUrl),
    });

    return updated ?? asset;
  }
}
