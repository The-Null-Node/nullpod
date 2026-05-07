import type { VideoAssetIngestStatus, VideoProviderKind } from "@/types/domain";

export type ProviderAsset = {
  providerAssetId: string;
  title: string;
  durationMs: number;
  sourceUrl: string | null;
  playbackHlsUrl: string | null;
  playbackDashUrl: string | null;
  downloadUrl: string | null;
  previewUrl: string | null;
  thumbnailUrl: string | null;
  ingestStatus: VideoAssetIngestStatus;
  metadata: Record<string, unknown> | null;
};

export type DirectUploadTicket = {
  providerAssetId: string;
  uploadUrl: string;
};

export type CreateDirectUploadInput = {
  title: string;
  creatorId: string;
  maxDurationSeconds: number;
  metadata?: Record<string, unknown>;
  requireSignedUrls?: boolean;
  allowedOrigins?: string[];
};

export type ImportFromUrlInput = {
  title: string;
  sourceUrl: string;
  creatorId: string;
  metadata?: Record<string, unknown>;
  requireSignedUrls?: boolean;
  allowedOrigins?: string[];
};

export type UploadFileInput = {
  title: string;
  filePath: string;
  creatorId: string;
  metadata?: Record<string, unknown>;
};

export type CreateClipInput = {
  providerAssetId: string;
  title: string;
  startMs: number;
  endMs: number;
  creatorId: string;
  metadata?: Record<string, unknown>;
};

export interface VideoProvider {
  readonly kind: VideoProviderKind;
  isConfigured(): boolean;
  createDirectUpload(input: CreateDirectUploadInput): Promise<DirectUploadTicket>;
  importFromUrl(input: ImportFromUrlInput): Promise<ProviderAsset>;
  uploadFile(input: UploadFileInput): Promise<ProviderAsset>;
  getAsset(providerAssetId: string): Promise<ProviderAsset>;
  createClip(input: CreateClipInput): Promise<ProviderAsset>;
  ensureDownload(providerAssetId: string): Promise<string | null>;
}
