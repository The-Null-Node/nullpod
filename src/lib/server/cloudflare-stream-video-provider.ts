import fs from "node:fs/promises";
import { getCloudflareStreamConfig } from "@/lib/server/env";
import type {
  CreateClipInput,
  CreateDirectUploadInput,
  DirectUploadTicket,
  ImportFromUrlInput,
  ProviderAsset,
  UploadFileInput,
  VideoProvider,
} from "./video-provider";

type CloudflareEnvelope<T> = {
  success: boolean;
  result: T;
  errors: Array<{ message: string }>;
};

type CloudflareStreamAsset = {
  uid: string;
  meta?: { name?: string };
  duration?: number;
  readyToStream?: boolean;
  thumbnail?: string;
  preview?: string;
  playback?: {
    hls?: string;
    dash?: string;
  };
  status?: {
    state?: string;
  };
};

const normalizeStatus = (state?: string, readyToStream?: boolean) => {
  if (readyToStream || state === "ready") return "ready" as const;
  if (state === "error") return "error" as const;
  if (state === "pendingupload" || state === "downloading") {
    return "uploading" as const;
  }
  return "processing" as const;
};

const toProviderAsset = (
  asset: CloudflareStreamAsset,
  fallbackTitle: string,
  downloadUrl: string | null = null,
): ProviderAsset => ({
  providerAssetId: asset.uid,
  title: asset.meta?.name ?? fallbackTitle,
  durationMs: Math.max(0, Math.round((asset.duration ?? 0) * 1000)),
  sourceUrl: null,
  playbackHlsUrl: asset.playback?.hls ?? null,
  playbackDashUrl: asset.playback?.dash ?? null,
  downloadUrl,
  previewUrl: asset.preview ?? null,
  thumbnailUrl: asset.thumbnail ?? null,
  ingestStatus: normalizeStatus(asset.status?.state, asset.readyToStream),
  metadata: asset.meta ?? null,
});

export class CloudflareStreamVideoProvider implements VideoProvider {
  readonly kind = "cloudflare_stream" as const;

  isConfigured() {
    return getCloudflareStreamConfig().enabled;
  }

  private async request<T>(path: string, init?: RequestInit) {
    const { accountId, apiToken, enabled } = getCloudflareStreamConfig();
    if (!enabled) {
      throw new Error(
        "Cloudflare Stream is not configured. Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_STREAM_API_TOKEN.",
      );
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/stream${path}`,
      {
        ...init,
        headers: {
          Authorization: `Bearer ${apiToken}`,
          ...(init?.headers ?? {}),
        },
      },
    );

    const payload = (await response.json()) as CloudflareEnvelope<T>;
    if (!response.ok || !payload.success) {
      const message = payload.errors?.[0]?.message ?? `Cloudflare error ${response.status}`;
      throw new Error(message);
    }

    return payload.result;
  }

  async createDirectUpload(input: CreateDirectUploadInput): Promise<DirectUploadTicket> {
    const result = await this.request<{ uid: string; uploadURL: string }>(
      "/direct_upload",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creator: input.creatorId,
          maxDurationSeconds: input.maxDurationSeconds,
          requireSignedURLs: input.requireSignedUrls ?? false,
          allowedOrigins: input.allowedOrigins ?? [],
          meta: {
            name: input.title,
            ...(input.metadata ?? {}),
          },
        }),
      },
    );

    return {
      providerAssetId: result.uid,
      uploadUrl: result.uploadURL,
    };
  }

  async importFromUrl(input: ImportFromUrlInput) {
    const result = await this.request<CloudflareStreamAsset>("/copy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: input.sourceUrl,
        creator: input.creatorId,
        requireSignedURLs: input.requireSignedUrls ?? false,
        allowedOrigins: input.allowedOrigins ?? [],
        meta: {
          name: input.title,
          ...(input.metadata ?? {}),
        },
      }),
    });

    return toProviderAsset(result, input.title);
  }

  async uploadFile(input: UploadFileInput) {
    const formData = new FormData();
    const contents = await fs.readFile(input.filePath);
    formData.append("file", new Blob([contents]), input.title);

    const { apiToken, enabled } = getCloudflareStreamConfig();
    if (!enabled) {
      throw new Error(
        "Cloudflare Stream is not configured. Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_STREAM_API_TOKEN.",
      );
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${getCloudflareStreamConfig().accountId}/stream`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
        },
        body: formData,
      },
    );

    const payload = (await response.json()) as CloudflareEnvelope<CloudflareStreamAsset>;
    if (!response.ok || !payload.success) {
      const message = payload.errors?.[0]?.message ?? `Cloudflare error ${response.status}`;
      throw new Error(message);
    }

    return toProviderAsset(payload.result, input.title);
  }

  async getAsset(providerAssetId: string) {
    const result = await this.request<CloudflareStreamAsset>(`/${providerAssetId}`);
    return toProviderAsset(result, providerAssetId);
  }

  async createClip(input: CreateClipInput) {
    const result = await this.request<CloudflareStreamAsset>("/clip", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clippedFromVideoUID: input.providerAssetId,
        startTimeSeconds: Math.floor(input.startMs / 1000),
        endTimeSeconds: Math.ceil(input.endMs / 1000),
        creator: input.creatorId,
        meta: {
          name: input.title,
          ...(input.metadata ?? {}),
        },
      }),
    });

    return toProviderAsset(result, input.title);
  }

  async ensureDownload(providerAssetId: string) {
    await this.request<Record<string, never>>(`/${providerAssetId}/downloads/default`, {
      method: "POST",
    });

    const downloads = await this.request<
      Record<string, { status?: string; url?: string | null }>
    >(`/${providerAssetId}/downloads`);

    return downloads.default?.url ?? null;
  }
}
