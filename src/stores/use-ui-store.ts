import { create } from "zustand";
import { devtools } from "zustand/middleware";
import type { MarkerKind } from "@/types/domain";

type OverlayType =
  | "none"
  | "create-marker"
  | "pick-static-ad"
  | "pick-ab-ads"
  | "ab-results";

type UiState = {
  overlay: OverlayType;
  selectedEpisodeId: string;
  pendingMarkerKind: MarkerKind | null;
  pendingMarkerTimeMs: number | null;
  selectedStaticAdId: string | null;
  selectedAbAdIds: string[];
  activeMarkerId: string | null;
  editingMarkerId: string | null;
  setActiveMarkerId: (id: string | null) => void;
  setOverlay: (overlay: OverlayType) => void;
  setSelectedEpisodeId: (id: string) => void;
  openCreateMarker: (timeMs?: number) => void;
  startEditingMarker: (args: {
    markerId: string;
    kind: MarkerKind;
    timeMs: number;
    staticAdId?: string;
    abAdIds?: string[];
  }) => void;
  choosePendingMarkerKind: (kind: MarkerKind) => void;
  openStaticPicker: () => void;
  openAbPicker: () => void;
  selectStaticAd: (adId: string) => void;
  toggleAbAd: (adId: string) => void;
  showAbResults: (markerId?: string) => void;
  closeOverlay: () => void;
  resetMarkerFlow: () => void;
};

export const useUiStore = create<UiState>()(
  devtools(
    (set, get) => ({
      overlay: "none",
      selectedEpisodeId: "",
      pendingMarkerKind: null,
      pendingMarkerTimeMs: null,
      selectedStaticAdId: null,
      selectedAbAdIds: [],
      activeMarkerId: null,
      editingMarkerId: null,
      setActiveMarkerId: (activeMarkerId) => set({ activeMarkerId }),
      setOverlay: (overlay) => set({ overlay }),
      setSelectedEpisodeId: (selectedEpisodeId) => set({ selectedEpisodeId }),
      openCreateMarker: (timeMs) =>
        set({
          overlay: "create-marker",
          pendingMarkerTimeMs: timeMs ?? null,
          pendingMarkerKind: null,
          selectedStaticAdId: null,
          selectedAbAdIds: [],
          editingMarkerId: null,
        }),
      startEditingMarker: ({ markerId, kind, timeMs, staticAdId, abAdIds }) =>
        set({
          activeMarkerId: markerId,
          editingMarkerId: markerId,
          pendingMarkerKind: kind,
          pendingMarkerTimeMs: timeMs,
          selectedStaticAdId: staticAdId ?? null,
          selectedAbAdIds: abAdIds ?? [],
          overlay:
            kind === "auto"
              ? "create-marker"
              : kind === "static"
                ? "pick-static-ad"
                : "pick-ab-ads",
        }),
      choosePendingMarkerKind: (pendingMarkerKind) => set({ pendingMarkerKind }),
      openStaticPicker: () => set({ overlay: "pick-static-ad" }),
      openAbPicker: () => set({ overlay: "pick-ab-ads" }),
      selectStaticAd: (selectedStaticAdId) => set({ selectedStaticAdId }),
      toggleAbAd: (adId) =>
        set((state) => ({
          selectedAbAdIds: state.selectedAbAdIds.includes(adId)
            ? state.selectedAbAdIds.filter((id) => id !== adId)
            : state.selectedAbAdIds.length >= 2
              ? state.selectedAbAdIds
              : [...state.selectedAbAdIds, adId],
        })),
      showAbResults: (markerId) =>
        set({ overlay: "ab-results", activeMarkerId: markerId ?? null }),
      closeOverlay: () => set({ overlay: "none" }),
      resetMarkerFlow: () => {
        const selectedEpisodeId = get().selectedEpisodeId;
        const activeMarkerId = get().activeMarkerId;
        set({
          overlay: "none",
          selectedEpisodeId,
          pendingMarkerKind: null,
          pendingMarkerTimeMs: null,
          selectedStaticAdId: null,
          selectedAbAdIds: [],
          activeMarkerId,
          editingMarkerId: null,
        });
      },
    }),
    { name: "ui-store" },
  ),
);
