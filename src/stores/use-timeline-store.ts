import { create } from "zustand";
import { devtools } from "zustand/middleware";

type TimelineSnapshot = {
  zoom: number;
};

const MIN_TIMELINE_SCALE = 2;

export const getTimelineScaleFromZoom = (zoom: number) =>
  MIN_TIMELINE_SCALE + zoom / 100;

type TimelineState = {
  zoom: number;
  timelineScale: number;
  playhead: number;
  draftPositions: Record<string, number>;
  undoStack: TimelineSnapshot[];
  redoStack: TimelineSnapshot[];
  hydrateTimeline: (state: {
    zoom: number;
    playhead: number;
    timelineScale?: number;
  }) => void;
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
      zoom: 0,
      timelineScale: getTimelineScaleFromZoom(0),
      playhead: 21.8,
      draftPositions: {},
      undoStack: [],
      redoStack: [],
      hydrateTimeline: ({ zoom, playhead, timelineScale }) =>
        set({
          zoom,
          playhead,
          timelineScale: timelineScale ?? getTimelineScaleFromZoom(zoom),
          draftPositions: {},
          undoStack: [],
          redoStack: [],
        }),
      setZoom: (zoom) =>
        set((state) => ({
          zoom,
          timelineScale: getTimelineScaleFromZoom(zoom),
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
          timelineScale: getTimelineScaleFromZoom(prev.zoom),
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
          timelineScale: getTimelineScaleFromZoom(next.zoom),
          redoStack: state.redoStack.slice(0, -1),
          undoStack: [...state.undoStack, { zoom: state.zoom }],
        });
      },
    }),
    { name: "timeline-store" },
  ),
);
