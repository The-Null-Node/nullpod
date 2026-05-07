"use client";

import { usePlaybackStore } from "@/stores/use-playback-store";

import { useTimelineStore } from "@/stores/use-timeline-store";
import { useUiStore } from "@/stores/use-ui-store";
import { useWaveformStore } from "@/stores/use-waveform-store";

export function StoreMount() {
  usePlaybackStore();
  useTimelineStore();
  useUiStore();
  useWaveformStore();
  return null;
}
