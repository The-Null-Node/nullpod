import fs from "node:fs/promises";
import path from "node:path";
import { unstable_dev } from "wrangler";
import { getLocalConfigValue } from "./wrangler-auth";

export type CloudflareStreamVideo = {
  uid: string;
  creator?: string;
  created?: string;
  duration?: number;
  meta?: { name?: string } & Record<string, unknown>;
  playback?: {
    hls?: string;
    dash?: string;
  };
  preview?: string;
  readyToStream?: boolean;
  requireSignedURLs?: boolean;
  size?: number;
  status?: {
    state?: string;
    pctComplete?: string;
    errorReasonCode?: string;
    errorReasonText?: string;
  };
  thumbnail?: string;
};

export type StreamSeedMap = {
  accountId?: string;
  assets: Record<string, string>;
};

export type NormalizedStreamVideo = {
  uid: string;
  name: string | null;
  creator: string | null;
  createdAt: string | null;
  durationMs: number;
  playbackHlsUrl: string | null;
  playbackDashUrl: string | null;
  previewUrl: string | null;
  thumbnailUrl: string | null;
  readyToStream: boolean;
  requireSignedUrls: boolean;
  sizeBytes: number | null;
  ingestStatus: string | null;
  meta: Record<string, unknown> | null;
};

export const normalizeStreamVideo = (
  video: CloudflareStreamVideo,
): NormalizedStreamVideo => {
  const previewUrl = video.preview ?? null;
  const thumbnailUrl = video.thumbnail ?? null;
  const derivedUid =
    video.uid ||
    previewUrl?.match(/cloudflarestream\.com\/([^/]+)\//)?.[1] ||
    thumbnailUrl?.match(/cloudflarestream\.com\/([^/]+)\//)?.[1] ||
    "";
  const streamBaseUrl = previewUrl
    ? previewUrl.replace(/\/watch$/, "")
    : thumbnailUrl
      ? thumbnailUrl.replace(/\/thumbnails\/thumbnail\.jpg$/, "")
      : null;

  return {
    uid: derivedUid,
    name: video.meta?.name ?? null,
    creator: video.creator ?? null,
    createdAt: video.created ?? null,
    durationMs: Math.max(0, Math.round((video.duration ?? 0) * 1000)),
    playbackHlsUrl:
      video.playback?.hls ??
      (streamBaseUrl && video.readyToStream
        ? `${streamBaseUrl}/manifest/video.m3u8`
        : null),
    playbackDashUrl:
      video.playback?.dash ??
      (streamBaseUrl && video.readyToStream
        ? `${streamBaseUrl}/manifest/video.mpd`
        : null),
    previewUrl,
    thumbnailUrl,
    readyToStream: Boolean(video.readyToStream),
    requireSignedUrls: Boolean(video.requireSignedURLs),
    sizeBytes: typeof video.size === "number" ? video.size : null,
    ingestStatus: video.status?.state ?? null,
    meta: video.meta ?? null,
  };
};

export const loadSeedMap = async (mapPath: string) => {
  const resolvedPath = path.resolve(process.cwd(), mapPath);
  const contents = await fs.readFile(resolvedPath, "utf8");
  const payload = JSON.parse(contents) as StreamSeedMap;

  if (!payload.assets || typeof payload.assets !== "object") {
    throw new Error(
      `Seed map at ${resolvedPath} must include an assets object`,
    );
  }

  return {
    path: resolvedPath,
    payload,
  };
};

export const resolveAccountId = (
  override?: string | null,
  fallback?: string | null,
) => {
  const accountId =
    override || fallback || getLocalConfigValue("CLOUDFLARE_ACCOUNT_ID") || "";
  if (!accountId) {
    throw new Error(
      "Cloudflare account ID is required. Provide it via --account-id, the mapping file, or CLOUDFLARE_ACCOUNT_ID.",
    );
  }
  return accountId;
};

export const streamRequest = async <T>(
  accountId: string,
  resourcePath: string,
  query?: Record<string, string | number | boolean | undefined>,
) => {
  const client = await createStreamBindingClient(accountId);
  try {
    return await client.request<T>(resourcePath, query);
  } finally {
    await client.close();
  }
};

export const createStreamBindingClient = async (accountId: string) => {
  const previousAccountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  process.env.CLOUDFLARE_ACCOUNT_ID = accountId;

  const worker = await unstable_dev(
    "scripts/cloudflare/stream-binding-worker.ts",
    {
      config: "scripts/cloudflare/wrangler.stream.jsonc",
      logLevel: "error",
      experimental: {
        disableExperimentalWarning: true,
        showInteractiveDevSession: false,
        watch: false,
      },
    },
  );

  return {
    request: async <T>(
      nextResourcePath: string,
      nextQuery?: Record<string, string | number | boolean | undefined>,
    ) => {
      const nextSearchParams = new URLSearchParams();
      if (nextQuery) {
        for (const [key, value] of Object.entries(nextQuery)) {
          if (value === undefined || value === null || value === "") continue;
          nextSearchParams.set(key, `${value}`);
        }
      }

      const nextQueryString = nextSearchParams.toString();
      const response = await worker.fetch(
        `http://cloudflare.local${nextResourcePath}${nextQueryString ? `?${nextQueryString}` : ""}`,
      );
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          errorText || `Stream binding request failed with ${response.status}`,
        );
      }

      return (await response.json()) as T;
    },
    close: async () => {
      await worker.stop();
      if (previousAccountId === undefined) {
        delete process.env.CLOUDFLARE_ACCOUNT_ID;
      } else {
        process.env.CLOUDFLARE_ACCOUNT_ID = previousAccountId;
      }
    },
  };
};
