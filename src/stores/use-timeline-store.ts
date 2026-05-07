import { create } from "zustand";
import { devtools } from "zustand/middleware";

type TimelineSnapshot = {
  zoom: number;
};

type TimelineState = {
  zoom: number;
  timelineScale: number;
  playhead: number;
  draftPositions: Record<string, number>;
  undoStack: TimelineSnapshot[];
  redoStack: TimelineSnapshot[];
  setZoom: (zoom: number) => void;
  setTimelineScale: (timelineScale: number) => void;
  setPlayhead: (playhead: number) => void;
  setDraftPosition: (id: string, position: number) => void;
  clearDraftPosition: (id: string) => void;
  undo: () => void;
  redo: () => void;
};

export const useTimelineStore = create<TimelineState>()(
  devtools(
    (set, get) => ({
      zoom: 48,
      timelineScale: 1.48,
      playhead: 21.8,
      draftPositions: {},
      undoStack: [],
      redoStack: [],
      setZoom: (zoom) =>
        set((state) => ({
          zoom,
          timelineScale: 1 + zoom / 100,
          undoStack: [...state.undoStack, { zoom: state.zoom }],
          redoStack: [],
        })),
      setTimelineScale: (timelineScale) => set({ timelineScale }),
      setPlayhead: (playhead) => set({ playhead }),
      setDraftPosition: (id, position) =>
        set((state) => ({
          draftPositions: {
            ...state.draftPositions,
            [id]: position,
          },
        })),
      clearDraftPosition: (id) =>
        set((state) => {
          const next = { ...state.draftPositions };
          delete next[id];
          return { draftPositions: next };
        }),
      undo: () => {
        const state = get();
        const prev = state.undoStack[state.undoStack.length - 1];
        if (!prev) return;
        set({
          zoom: prev.zoom,
          undoStack: state.undoStack.slice(0, -1),
          redoStack: [...state.redoStack, { zoom: state.zoom }],
        });
      },
      redo: () => {
        const state = get();
        const next = state.redoStack[state.redoStack.length - 1];
        if (!next) return;
        set({
          zoom: next.zoom,
          redoStack: state.redoStack.slice(0, -1),
          undoStack: [...state.undoStack, { zoom: state.zoom }],
        });
      },
    }),
    { name: "timeline-store" },
  ),
);
