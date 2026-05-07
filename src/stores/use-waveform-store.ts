import { create } from "zustand";
import { devtools } from "zustand/middleware";

type WaveformState = {
  samplesByAssetId: Record<string, number[]>;
  getSamplesForAsset: (assetId: string) => number[];
  setSamplesForAsset: (assetId: string, samples: number[]) => void;
  ensureMockSamplesForAsset: (assetId: string, count?: number) => void;
};

const createMockSamples = (count: number, seed = 1) => {
  const rand = (index: number) => {
    const x = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  const values: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const smooth = Math.abs(Math.sin((i + seed) * 0.11)) * 0.58;
    const pulse = Math.abs(Math.cos((i + seed * 2) * 0.043)) * 0.26;
    const grain = rand(i) * 0.12;
    const spike = i % 17 === 0 ? 0.12 : 0;
    const amp = 0.06 + smooth + pulse + grain + spike;
    values.push(Math.min(1, Math.max(0.08, amp)));
  }
  return values;
};

const hashAsset = (assetId: string) =>
  assetId.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) || 1;

export const useWaveformStore = create<WaveformState>()(
  devtools(
    (set, get) => ({
      samplesByAssetId: {},
      getSamplesForAsset: (assetId) => get().samplesByAssetId[assetId] ?? [],
      setSamplesForAsset: (assetId, samples) =>
        set((state) => ({
          samplesByAssetId: {
            ...state.samplesByAssetId,
            [assetId]: samples,
          },
        })),
      ensureMockSamplesForAsset: (assetId, count = 320) => {
        if (get().samplesByAssetId[assetId]) return;
        const seed = hashAsset(assetId);
        const samples = createMockSamples(count, seed);
        set((state) => ({
          samplesByAssetId: {
            ...state.samplesByAssetId,
            [assetId]: samples,
          },
        }));
      },
    }),
    { name: "waveform-store" },
  ),
);
