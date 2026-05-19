import { create } from "zustand";
import { devtools } from "zustand/middleware";

type PlaybackState = {
  currentTimeMs: number;
  durationMs: number;
  isPlaying: boolean;
  activeSegmentId: string | null;
  activeAssetId: string | null;
  hydratePlayback: (state: {
    currentTimeMs: number;
    durationMs: number;
    isPlaying?: boolean;
    activeSegmentId?: string | null;
    activeAssetId?: string | null;
  }) => void;
  setActiveSegment: (state: {
    activeSegmentId: string | null;
    activeAssetId: string | null;
  }) => void;
  setTimeMs: (timeMs: number) => void;
  setDurationMs: (durationMs: number) => void;
  togglePlay: () => void;
  skipByMs: (delta: number) => void;
};

export const usePlaybackStore = create<PlaybackState>()(
  devtools(
    (set, get) => ({
      currentTimeMs: 0,
      durationMs: 0,
      isPlaying: false,
      activeSegmentId: null,
      activeAssetId: null,
      hydratePlayback: ({
        currentTimeMs,
        durationMs,
        isPlaying = false,
        activeSegmentId = null,
        activeAssetId = null,
      }) =>
        set({
          currentTimeMs,
          durationMs,
          isPlaying,
          activeSegmentId,
          activeAssetId,
        }),
      setActiveSegment: ({ activeSegmentId, activeAssetId }) =>
        set({ activeSegmentId, activeAssetId }),
      setTimeMs: (currentTimeMs) => set({ currentTimeMs }),
      setDurationMs: (durationMs) => set({ durationMs }),
      togglePlay: () => set({ isPlaying: !get().isPlaying }),
      skipByMs: (delta) => {
        const next = Math.min(
          Math.max(get().currentTimeMs + delta, 0),
          get().durationMs || Number.MAX_SAFE_INTEGER,
        );
        set({ currentTimeMs: next });
      },
    }),
    { name: "playback-store" },
  ),
);
