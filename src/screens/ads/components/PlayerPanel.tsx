"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from "react";
import Hls from "hls.js";
import {
  LoaderCircle,
  Pause,
  Play,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import {
  HoldSeekBackwardIcon,
  HoldSeekForwardIcon,
  JumpBackTenIcon,
  JumpForwardTenIcon,
  JumpToEndIcon,
  JumpToStartIcon,
} from "./player/PlayerVectorIcons";

type QualityOption = {
  label: string;
  levelIndex: number;
  height: number;
  bitrate: number;
};

type QualityLevelShape = {
  height?: number;
  bitrate?: number;
};

const AUTO_QUALITY_LEVEL = -1;
const MAX_MANUAL_QUALITY_OPTIONS = 4;
const HOLD_SKIP_DELAY_MS = 240;
const HOLD_SKIP_INTERVAL_MS = 160;
const DEFAULT_SEEK_EPSILON_S = 0.05;
const LIVE_SCRUB_SEEK_EPSILON_S = 1 / 90;

const formatQualityLabel = (level: QualityLevelShape, index: number) => {
  if (level.height) {
    return `${level.height}p`;
  }

  if (level.bitrate) {
    return `${Math.round(level.bitrate / 1000)} kbps`;
  }

  return `Level ${index + 1}`;
};

const getQualityOptions = (levels: QualityLevelShape[]) => {
  const seenHeights = new Set<number>();

  return levels
    .map((level, index) => ({ level, index }))
    .sort(
      (a, b) =>
        (b.level.height ?? 0) - (a.level.height ?? 0) ||
        (b.level.bitrate ?? 0) - (a.level.bitrate ?? 0),
    )
    .filter(({ level }) => {
      const height = level.height ?? 0;

      if (height <= 0 || seenHeights.has(height)) {
        return false;
      }

      seenHeights.add(height);
      return true;
    })
    .slice(0, MAX_MANUAL_QUALITY_OPTIONS)
    .map(({ level, index }) => ({
      label: formatQualityLabel(level, index),
      levelIndex: index,
      height: level.height ?? 0,
      bitrate: level.bitrate ?? 0,
    }));
};

export function PlayerPanel({
  videoRef,
  streamUrl,
  segmentId,
  statusLabel,
  poster,
  isPlaying,
  currentTimeMs,
  durationMs,
  mediaSourceTimeMs,
  isScrubbing,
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
  currentTimeMs: number;
  durationMs: number;
  mediaSourceTimeMs: number;
  isScrubbing: boolean;
  seekToken: number;
  onMediaTimeUpdate: (v: number) => void;
  onSeekToMs: (v: number) => void;
  onSkipByMs: (delta: number) => void;
  togglePlay: () => void;
}) {
  const hlsRef = useRef<Hls | null>(null);
  const mountedSourceUrlRef = useRef<string | null>(null);
  const playbackIntentRef = useRef(isPlaying);
  const currentTimeMsRef = useRef(currentTimeMs);
  const mediaSourceTimeRef = useRef(mediaSourceTimeMs);
  const pendingSeekMsRef = useRef(0);
  const resumeOnCanPlayRef = useRef(false);
  const scrubWasPausedBeforeRef = useRef<boolean | null>(null);
  const sourceMountInFlightRef = useRef(false);
  const qualitySwitchInFlightRef = useRef(false);
  const holdSkipTimeoutRef = useRef<number | null>(null);
  const holdSkipIntervalRef = useRef<number | null>(null);
  const selectedQualityLevelRef = useRef<number>(AUTO_QUALITY_LEVEL);
  const requestedQualityLevelRef = useRef<number>(AUTO_QUALITY_LEVEL);
  const [isLoadingSource, setIsLoadingSource] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [qualityOptions, setQualityOptions] = useState<QualityOption[]>([]);
  const [selectedQualityLevel, setSelectedQualityLevel] =
    useState<number>(AUTO_QUALITY_LEVEL);
  const [isQualityMenuOpen, setIsQualityMenuOpen] = useState(false);

  const applyMediaSeek = useCallback(
    (
      player: HTMLVideoElement,
      targetTimeMs: number,
      reason: "prop-sync" | "loadedmetadata" | "canplay" | "live-scrub",
    ) => {
      const nextTime = Math.max(targetTimeMs, 0) / 1000;
      pendingSeekMsRef.current = targetTimeMs;

      if (reason === "prop-sync" && player.readyState < 1) {
        return;
      }

      const seekEpsilon =
        reason === "live-scrub"
          ? LIVE_SCRUB_SEEK_EPSILON_S
          : DEFAULT_SEEK_EPSILON_S;

      if (Math.abs(player.currentTime - nextTime) <= seekEpsilon) {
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

  const stopHoldSkip = useCallback(() => {
    if (holdSkipTimeoutRef.current !== null) {
      window.clearTimeout(holdSkipTimeoutRef.current);
      holdSkipTimeoutRef.current = null;
    }
    if (holdSkipIntervalRef.current !== null) {
      window.clearInterval(holdSkipIntervalRef.current);
      holdSkipIntervalRef.current = null;
    }
  }, []);

  const syncPlaybackIntent = useCallback(
    (player: HTMLVideoElement, reason: string) => {
      if (playbackIntentRef.current || resumeOnCanPlayRef.current) {
        if (sourceMountInFlightRef.current && player.readyState < 2) {
          resumeOnCanPlayRef.current = true;
          return;
        }

        resumeOnCanPlayRef.current = false;
        void player.play().catch((error) => {
          console.error("[playback-plan] play-failed", {
            reason,
            segmentId,
            streamUrl,
            message: error instanceof Error ? error.message : String(error),
          });
        });
        return;
      }

      player.pause();
    },
    [segmentId, streamUrl],
  );

  const completeSourceLoad = useCallback(
    (
      player: HTMLVideoElement,
      reason: "loadeddata" | "canplay" | "playing" | "frag-buffered",
    ) => {
      sourceMountInFlightRef.current = false;
      setIsLoadingSource(false);

      if (
        player.readyState >= 2 &&
        (player.paused || resumeOnCanPlayRef.current) &&
        (playbackIntentRef.current || resumeOnCanPlayRef.current)
      ) {
        syncPlaybackIntent(player, `source-load:${reason}`);
      }
    },
    [syncPlaybackIntent],
  );

  const qualityMenuOptions = useMemo(
    () => [{ label: "Auto", levelIndex: AUTO_QUALITY_LEVEL }, ...qualityOptions],
    [qualityOptions],
  );

  const isHlsStream = Boolean(streamUrl?.includes(".m3u8"));
  const supportsManualQualitySwitching =
    isHlsStream && Hls.isSupported() && qualityOptions.length > 0;

  const startHoldSkip = useCallback(
    (deltaMs: number) => {
      stopHoldSkip();
      holdSkipTimeoutRef.current = window.setTimeout(() => {
        onSeekToMs(currentTimeMsRef.current + deltaMs);
        holdSkipIntervalRef.current = window.setInterval(() => {
          onSeekToMs(currentTimeMsRef.current + deltaMs);
        }, HOLD_SKIP_INTERVAL_MS);
      }, HOLD_SKIP_DELAY_MS);
    },
    [onSeekToMs, stopHoldSkip],
  );

  const applyQualityLevel = useCallback(
    (levelIndex: number) => {
      const hls = hlsRef.current;
      const player = videoRef.current;
      requestedQualityLevelRef.current = levelIndex;
      setSelectedQualityLevel(levelIndex);
      setIsQualityMenuOpen(false);

      if (!hls || !player || !Hls.isSupported()) {
        return;
      }

      qualitySwitchInFlightRef.current = true;
      resumeOnCanPlayRef.current = !player.paused && !player.ended;
      setIsLoadingSource(false);
      setIsBuffering(true);
      console.log("[playback-quality] request", {
        segmentId,
        streamUrl,
        levelIndex,
      });

      if (levelIndex === AUTO_QUALITY_LEVEL) {
        hls.currentLevel = AUTO_QUALITY_LEVEL;
        hls.loadLevel = AUTO_QUALITY_LEVEL;
        hls.nextLevel = AUTO_QUALITY_LEVEL;
        return;
      }

      hls.currentLevel = levelIndex;
      hls.loadLevel = levelIndex;
      hls.nextLevel = levelIndex;
    },
    [segmentId, streamUrl, videoRef],
  );

  useEffect(() => {
    playbackIntentRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    currentTimeMsRef.current = currentTimeMs;
  }, [currentTimeMs]);

  useEffect(() => {
    mediaSourceTimeRef.current = mediaSourceTimeMs;
  }, [mediaSourceTimeMs]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player || !streamUrl) return;

    pendingSeekMsRef.current = mediaSourceTimeRef.current;

    if (mountedSourceUrlRef.current === streamUrl) {
      const hasMountedSource =
        hlsRef.current !== null ||
        player.currentSrc !== "" ||
        player.src !== "";

      if (hasMountedSource) {
        return;
      }
    }

    resumeOnCanPlayRef.current = playbackIntentRef.current;
    sourceMountInFlightRef.current = true;
    setIsLoadingSource(true);
    setIsBuffering(false);
    setIsQualityMenuOpen(false);
    qualitySwitchInFlightRef.current = false;
    setQualityOptions([]);
    requestedQualityLevelRef.current = AUTO_QUALITY_LEVEL;
    selectedQualityLevelRef.current = AUTO_QUALITY_LEVEL;
    setSelectedQualityLevel(AUTO_QUALITY_LEVEL);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    player.pause();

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

    if (Hls.isSupported()) {
      const hls = new Hls();
      console.log("[playback-plan] player:mount-source", {
        strategy: "hls.js",
        streamUrl,
        segmentId,
      });
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        const nextOptions = getQualityOptions(hls.levels);
        setQualityOptions(nextOptions);
        hls.startLoad(mediaSourceTimeRef.current / 1000);
        console.log("[playback-quality] manifest-levels", {
          segmentId,
          streamUrl,
          manifestLevels: hls.levels.map((level, index) => ({
            index,
            height: level.height ?? 0,
            bitrate: level.bitrate ?? 0,
          })),
          displayedLevels: nextOptions,
        });
        if (requestedQualityLevelRef.current !== AUTO_QUALITY_LEVEL) {
          hls.currentLevel = requestedQualityLevelRef.current;
          hls.loadLevel = requestedQualityLevelRef.current;
          hls.nextLevel = requestedQualityLevelRef.current;
        }
      });
      hls.on(Hls.Events.FRAG_BUFFERED, () => {
        if (!sourceMountInFlightRef.current) {
          return;
        }

        completeSourceLoad(player, "frag-buffered");
      });
      hls.on(Hls.Events.LEVEL_SWITCHED, (_, data) => {
        selectedQualityLevelRef.current = data.level;
        qualitySwitchInFlightRef.current = false;
        if (requestedQualityLevelRef.current !== AUTO_QUALITY_LEVEL) {
          setSelectedQualityLevel(data.level);
        }
        setIsBuffering(false);
        console.log("[playback-quality] level-switched", {
          segmentId,
          streamUrl,
          requestedLevel: requestedQualityLevelRef.current,
          effectiveLevel: data.level,
        });
      });
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (data.fatal) {
          sourceMountInFlightRef.current = false;
          qualitySwitchInFlightRef.current = false;
          setIsLoadingSource(false);
          setIsBuffering(false);
        }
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
        if (mountedSourceUrlRef.current === streamUrl) {
          mountedSourceUrlRef.current = null;
        }
      };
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

    console.log("[playback-plan] player:mount-source", {
      strategy: "fallback-direct",
      streamUrl,
      segmentId,
    });
    player.src = streamUrl;
    mountedSourceUrlRef.current = streamUrl;
  }, [completeSourceLoad, isHlsStream, segmentId, streamUrl, videoRef]);

  useEffect(() => {
    pendingSeekMsRef.current = mediaSourceTimeMs;
  }, [mediaSourceTimeMs]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player || !streamUrl) return;

    if (isScrubbing) {
      if (scrubWasPausedBeforeRef.current === null) {
        scrubWasPausedBeforeRef.current = player.paused;
      }

      if (scrubWasPausedBeforeRef.current) {
        resumeOnCanPlayRef.current = true;
        void player.play().catch((error) => {
          console.error("[playback-plan] scrub-audio-preview-failed", {
            segmentId,
            streamUrl,
            message: error instanceof Error ? error.message : String(error),
          });
        });
      }

      return;
    }

    if (scrubWasPausedBeforeRef.current) {
      resumeOnCanPlayRef.current = false;
      player.pause();
    }

    scrubWasPausedBeforeRef.current = null;
  }, [isScrubbing, segmentId, streamUrl, videoRef]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player || !streamUrl) return;

    applyMediaSeek(
      player,
      pendingSeekMsRef.current,
      isScrubbing ? "live-scrub" : "prop-sync",
    );
  }, [applyMediaSeek, isScrubbing, seekToken, segmentId, streamUrl, videoRef]);

  useEffect(() => {
    const player = videoRef.current;
    if (!player || !streamUrl) return;

    syncPlaybackIntent(player, "playback-intent-change");
  }, [isPlaying, streamUrl, syncPlaybackIntent, videoRef]);

  useEffect(() => stopHoldSkip, [stopHoldSkip]);

  const overlayLabel = !streamUrl
    ? statusLabel
    : isLoadingSource
      ? "Loading video..."
      : isBuffering
        ? "Buffering..."
        : null;

  const qualityTriggerLabel =
    isHlsStream && !Hls.isSupported()
      ? "HLS Auto"
      : qualityMenuOptions.find(
            (option) => option.levelIndex === selectedQualityLevel,
          )?.label ?? "Auto";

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
          onLoadStart={() => {
            if (qualitySwitchInFlightRef.current) {
              setIsLoadingSource(false);
              setIsBuffering(true);
              return;
            }

            sourceMountInFlightRef.current = true;
            setIsLoadingSource(true);
          }}
          onLoadedMetadata={(event) => {
            applyMediaSeek(
              event.currentTarget,
              pendingSeekMsRef.current,
              "loadedmetadata",
            );
          }}
          onLoadedData={(event) => {
            completeSourceLoad(event.currentTarget, "loadeddata");
          }}
          onCanPlay={(event) => {
            applyMediaSeek(
              event.currentTarget,
              pendingSeekMsRef.current,
              "canplay",
            );
            completeSourceLoad(event.currentTarget, "canplay");
            setIsBuffering(false);
          }}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={(event) => {
            completeSourceLoad(event.currentTarget, "playing");
            setIsBuffering(false);
          }}
          onPause={() => {
            if (!isLoadingSource) {
              setIsBuffering(false);
            }
          }}
          onTimeUpdate={(event) => {
            const timeMs = Math.floor(event.currentTarget.currentTime * 1000);
            onMediaTimeUpdate(timeMs);
          }}
        />
        {overlayLabel ? (
          <div className="absolute inset-0 flex items-center justify-center bg-video-frame/80 px-6 text-center text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-white">
            <div className="flex items-center gap-3">
              {streamUrl ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
              <span>{overlayLabel}</span>
            </div>
          </div>
        ) : null}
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
              <JumpBackTenIcon className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] text-muted-foreground" />
            </button>
            <span>10s</span>
          </div>
          <button
            onPointerDown={(event) => {
              (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
              startHoldSkip(-10_000);
            }}
            onPointerUp={stopHoldSkip}
            onPointerCancel={stopHoldSkip}
            onPointerLeave={stopHoldSkip}
            onLostPointerCapture={stopHoldSkip}
          >
            <HoldSeekBackwardIcon className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)]" />
          </button>
          <button className="rounded-full" onClick={togglePlay}>
            {isPlaying ? (
              <Pause className="h-[var(--ads-size-36)] w-[var(--ads-size-36w)] fill-current" />
            ) : (
              <Play className="h-[var(--ads-size-36)] w-[var(--ads-size-36w)] fill-current" />
            )}
          </button>
          <button
            onPointerDown={(event) => {
              (event.currentTarget as Element).setPointerCapture?.(event.pointerId);
              startHoldSkip(10_000);
            }}
            onPointerUp={stopHoldSkip}
            onPointerCancel={stopHoldSkip}
            onPointerLeave={stopHoldSkip}
            onLostPointerCapture={stopHoldSkip}
          >
            <HoldSeekForwardIcon className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)]" />
          </button>
          <div className="flex items-center gap-2">
            <span>10s</span>
            <button onClick={() => onSkipByMs(10_000)}>
              <JumpForwardTenIcon className="h-[var(--ads-size-22)] w-[var(--ads-size-22w)] text-muted-foreground" />
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <DropdownMenu
            open={supportsManualQualitySwitching ? isQualityMenuOpen : false}
            onOpenChange={(open) => setIsQualityMenuOpen(open)}
          >
            <DropdownMenuTrigger asChild>
              <button
                className="rounded-full border border-border bg-background px-3 py-[6px] text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-foreground disabled:cursor-not-allowed disabled:opacity-60"
                disabled={!supportsManualQualitySwitching}
              >
                {qualityTriggerLabel}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="min-w-[120px] rounded-xl border-border bg-panel p-1 shadow-modal"
            >
              {qualityMenuOptions.map((option) => {
                const isSelected = selectedQualityLevel === option.levelIndex;

                return (
                  <DropdownMenuItem
                    key={option.levelIndex}
                    className={cn(
                      "rounded-lg px-3 py-2 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)]",
                      isSelected
                        ? "bg-surface-subtle text-foreground"
                        : "text-muted-foreground",
                    )}
                    onSelect={() => applyQualityLevel(option.levelIndex)}
                  >
                    {option.label}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="flex items-center gap-2">
            <span>Jump to end</span>
            <button
              className="rounded-full border border-border bg-background p-[var(--ads-size-8)]"
              onClick={() => onSeekToMs(durationMs)}
            >
              <JumpToEndIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
