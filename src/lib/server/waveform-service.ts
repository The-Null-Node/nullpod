import type { WaveformData } from "@/types/domain";
import type { DataStore } from "./data-store";
import type { VideoProvider } from "./video-provider";

const WAVEFORM_SAMPLES_PER_SECOND = 3;

const inflightWaveforms = new Map<string, Promise<WaveformData>>();

// Deterministic synthetic waveform generator for Cloudflare runtime.
// Real PCM-based analysis requires a Container with FFmpeg; the editor
// client already handles null/synthetic waveforms gracefully.
const createSyntheticSamples = (count: number, seed = 1) => {
  const rand = (index: number) => {
    const x = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  return Array.from({ length: count }, (_, index) => {
    const smooth = Math.abs(Math.sin((index + seed) * 0.11)) * 0.58;
    const pulse = Math.abs(Math.cos((index + seed * 2) * 0.043)) * 0.26;
    const grain = rand(index) * 0.12;
    const spike = index % 17 === 0 ? 0.12 : 0;
    const amp = 0.06 + smooth + pulse + grain + spike;
    return Math.min(1, Math.max(0.08, amp));
  });
};

const hashAsset = (assetId: string) =>
  assetId.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) || 1;

export class CloudflareWaveformService {
  constructor(
    private readonly dataStore: DataStore,
    private readonly videoProvider: VideoProvider,
  ) {}

  async ensureWaveform(assetId: string) {
    const cached = await this.dataStore.getWaveform(assetId);
    if (cached) return cached;

    const inflight = inflightWaveforms.get(assetId);
    if (inflight) return inflight;

    const generation = this.generateWaveform(assetId).finally(() => {
      inflightWaveforms.delete(assetId);
    });
    inflightWaveforms.set(assetId, generation);
    return generation;
  }

  private async generateWaveform(assetId: string): Promise<WaveformData> {
    const asset = await this.dataStore.getVideoAssetById(assetId);
    if (!asset) throw new Error(`Video asset ${assetId} not found`);

    const durationMs = Math.max(1, asset.durationMs);
    const durationSeconds = Math.ceil(durationMs / 1000);
    const sampleCount = Math.max(1, durationSeconds * WAVEFORM_SAMPLES_PER_SECOND);
    const samples = createSyntheticSamples(sampleCount, hashAsset(assetId));

    return this.dataStore.saveWaveform({
      assetId,
      durationMs,
      samples,
      samplesPerSecond: WAVEFORM_SAMPLES_PER_SECOND,
    });
  }
}
