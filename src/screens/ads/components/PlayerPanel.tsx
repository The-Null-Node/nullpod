"use client";

import { useCallback, useEffect, useRef, type RefObject } from "react";
import Hls from "hls.js";
import { ChevronsRight, Pause, Play, RotateCcw, RotateCw } from "lucide-react";

export function PlayerPanel({
  videoRef,
  streamUrl,
  segmentId,
  statusLabel,
  poster,
  isPlaying,
  durationMs,
  mediaSourceTimeMs,
  seekToken,
  onMediaTimeUpdate,
  onSeekToMs,
  onSkipByMs,
  togglePlay,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  streamUrl?: string;
  segmentId: string | null;
  statusLabel?: string | null;
  poster: string;
  isPlaying: boolean;
  durationMs: number;
  mediaSourceTimeMs: number;
  seekToken: number;
  onMediaTimeUpdate: (v: number) => void;
  onSeekToMs: (v: number) => void;
  onSkipByMs: (delta: number) => void;
  togglePlay: () => void;
}) {
  const hlsRef = useRef<Hls | null>(null);
  const mountedSourceUrlRef = useRef<string | null>(null);
  const pendingSeekMsRef = useRef(0);

  const applyMediaSeek = useCallback(
    (
      player: HTMLVideoElement,
      targetTimeMs: number,
      reason: "prop-sync" | "loadedmetadata" | "canplay",
    ) => {
      const nextTime = Math.max(targetTimeMs, 0) / 1000;
      pendingSeekMsRef.current = targetTimeMs;

      if (Math.abs(player.currentTime - nextTime) <= 0.25) {
        return;
      }

      console.log("[playback-plan] player:seek", {
        reason,
        streamUrl,
        targetTimeMs,
      });
      player.currentTime = nextTime;
    },
    [streamUrl],
  );

  useEffect(() => {
    const player = videoRef.current;
    if (!player || !streamUrl) return;

    pendingSeekMsRef.current = mediaSourceTimeMs;

    if (mountedSourceUrlRef.current === streamUrl) {
      return;
    }

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHlsStream = streamUrl.includes(".m3u8");
    if (!isHlsStream) {
      console.log("[playback-plan] player:mount-source", {
        strategy: "direct",
        streamUrl,
        segmentId,
      });
      player.src = streamUrl;
      mountedSourceUrlRef.current = streamUrl;
      return;
    }

    if (player.canPlayType("application/vnd.apple.mpegurl")) {
      console.log("[playback-plan] player:mount-source", {
        strategy: "native-hls",
        streamUrl,
        segmentId,
      });
      player.src = streamUrl;
      mountedSourceUrlRef.current = streamUrl;
      return;
    }

    if (!Hls.isSupported()) {
      console.log("[playback-plan] player:mount-source", {
        strategy: "fallback-direct",
        streamUrl,
        segmentId,
      });
      player.src = streamUrl;
      mountedSourceUrlRef.current = streamUrl;
      return;
    }

    const hls = new Hls();
    console.log("[playback-plan] player:mount-source", {
      strategy: "hls.js",
      streamUrl,
      segmentId,
    });
    hls.loadSource(streamUrl);
    hls.attachMedia(player);
    hlsRef.current = hls;
    mountedSourceUrlRef.current = streamUrl;

    return () => {
      hls.destroy();
      if (hlsRef.current === hls) {
        hlsRef.current = null;
      }
    };
  }, [mediaSourceTimeMs, segmentId, streamUrl, videoRef]);

  useEffect(() => {
    pendingSeekMsRef.current = mediaSourceTimeMs;
  }, [mediaSourceTimeMs]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player || !streamUrl) return;

    applyMediaSeek(player, pendingSeekMsRef.current, "prop-sync");
  }, [applyMediaSeek, seekToken, segmentId, streamUrl, videoRef]);

  return (
    <div className="flex min-h-[var(--ads-card-h)] min-w-0 flex-col rounded-2xl border border-border bg-panel p-[var(--ads-panel-p)] shadow-soft">
      <div
        className="relative overflow-hidden rounded-xl border border-border bg-video-frame"
        style={{
          aspectRatio: "var(--ads-player-aspect)",
          maxHeight: "var(--ads-player-preview-h)",
        }}
      >
        <video
          ref={videoRef}
          poster={poster}
          className="h-full w-full object-cover"
          onLoadedMetadata={(event) => {
            applyMediaSeek(
              event.currentTarget,
              pendingSeekMsRef.current,
              "loadedmetadata",
            );
          }}
          onCanPlay={(event) => {
            applyMediaSeek(
              event.currentTarget,
              pendingSeekMsRef.current,
              "canplay",
            );
          }}
          onTimeUpdate={(event) => {
            const timeMs = Math.floor(event.currentTarget.currentTime * 1000);
            onMediaTimeUpdate(timeMs);
          }}
        />
        {!streamUrl && statusLabel && (
          <div className="absolute inset-0 flex items-center justify-center bg-video-frame/80 px-6 text-center text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-white">
            {statusLabel}
          </div>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-[var(--ads-gap-12)] rounded-2xl border border-border bg-panel px-[var(--ads-chip-px)] py-[var(--ads-size-18)] text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground shadow-soft">
        <div className="flex items-center gap-2">
          <button
            className="rounded-full border border-border bg-background p-[var(--ads-size-8)]"
            onClick={() => onSeekToMs(0)}
          >
            <JumpToStartIcon className="h-3.5 w-3.5" />
          </button>
          <span>Jump to start</span>
        </div>
        <div className="flex items-center gap-[var(--ads-control-gap)] text-foreground">
          <div className="flex items-center gap-2">
            <button onClick={() => onSkipByMs(-10_000)}>
              <RotateCcw className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] text-muted-foreground" />
            </button>
            <span>10s</span>
          </div>
          <button onClick={() => onSkipByMs(-10_000)}>
            <ChevronsRight className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] -scale-x-100" />
          </button>
          <button className="rounded-full" onClick={togglePlay}>
            {isPlaying ? (
              <Pause className="h-[var(--ads-size-36)] w-[var(--ads-size-36w)] fill-current" />
            ) : (
              <Play className="h-[var(--ads-size-36)] w-[var(--ads-size-36w)] fill-current" />
            )}
          </button>
          <button onClick={() => onSkipByMs(10_000)}>
            <ChevronsRight className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)]" />
          </button>
          <div className="flex items-center gap-2">
            <span>10s</span>
            <button onClick={() => onSkipByMs(10_000)}>
              <RotateCw className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] text-muted-foreground" />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span>Jump to end</span>
          <button
            className="rounded-full border border-border bg-background p-[var(--ads-size-8)]"
            onClick={() => onSeekToMs(durationMs)}
          >
            <ChevronsRight className="h-3 w-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

function JumpToStartIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M3 2.5V13.5C3 13.6326 2.94732 13.7598 2.85355 13.8536C2.75979 13.9473 2.63261 14 2.5 14C2.36739 14 2.24021 13.9473 2.14645 13.8536C2.05268 13.7598 2 13.6326 2 13.5V2.5C2 2.36739 2.05268 2.24021 2.14645 2.14645C2.24021 2.05268 2.36739 2 2.5 2C2.63261 2 2.75979 2.05268 2.85355 2.14645C2.94732 2.24021 3 2.36739 3 2.5ZM14 7.5H9.5V3.5C9.50008 3.40105 9.4708 3.30431 9.41586 3.22201C9.36092 3.13971 9.28281 3.07556 9.19139 3.03769C9.09998 2.99981 8.99939 2.98991 8.90235 3.00924C8.8053 3.02856 8.71618 3.07624 8.64625 3.14625L4.14625 7.64625C4.09976 7.69269 4.06288 7.74783 4.03772 7.80853C4.01256 7.86923 3.99961 7.93429 3.99961 8C3.99961 8.06571 4.01256 8.13077 4.03772 8.19147C4.06288 8.25217 4.09976 8.30731 4.14625 8.35375L8.64625 12.8538C8.71618 12.9238 8.8053 12.9714 8.90235 12.9908C8.99939 13.0101 9.09998 13.0002 9.19139 12.9623C9.28281 12.9244 9.36092 12.8603 9.41586 12.778C9.4708 12.6957 9.50008 12.5989 9.5 12.5V8.5H14C14.1326 8.5 14.2598 8.44732 14.3536 8.35355C14.4473 8.25979 14.5 8.13261 14.5 8C14.5 7.86739 14.4473 7.74021 14.3536 7.64645C14.2598 7.55268 14.1326 7.5 14 7.5Z"
        fill="currentColor"
      />
    </svg>
  );
}
