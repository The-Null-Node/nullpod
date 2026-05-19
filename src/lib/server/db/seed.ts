import { randomUUID } from "node:crypto";
import { count } from "drizzle-orm";
import { db } from "./client";
import { stringifyJson } from "./json";
import {
  mockCatalog,
  type MockCatalogVideoAsset,
} from "./mock-catalog";
import {
  adMarkers,
  adVideoAssets,
  ads,
  editorSessions,
  exportJobs,
  podcasts,
  podcastEpisodes,
  sources,
  timelineSnapshots,
  users,
  videoAssets,
  videoClips,
  videoViews,
  waveforms,
} from "./schema";

const DEFAULT_WAVEFORM_SAMPLES_PER_SECOND = 3;

const createMockSamples = (countValue: number, seed = 1) => {
  const rand = (index: number) => {
    const x = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  return Array.from({ length: countValue }, (_, index) => {
    const smooth = Math.abs(Math.sin((index + seed) * 0.11)) * 0.58;
    const pulse = Math.abs(Math.cos((index + seed * 2) * 0.043)) * 0.26;
    const grain = rand(index) * 0.12;
    const spike = index % 17 === 0 ? 0.12 : 0;
    const amp = 0.06 + smooth + pulse + grain + spike;
    return Math.min(1, Math.max(0.08, amp));
  });
};

const hashAsset = (assetId: string) =>
  assetId.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0) || 1;

const localMediaUrl = (relativePath: string) =>
  `/api/local-media/${relativePath.split("/").map(encodeURIComponent).join("/")}`;

const buildSeededVideoAssetRow = (asset: MockCatalogVideoAsset, createdAt: string) => {
  if (asset.storage === "cloudflare_stream") {
    return {
      id: asset.id,
      kind: asset.kind,
      title: asset.title,
      description: asset.description,
      sourceUrl: null,
      durationMs: asset.durationMs,
      ownerUserId: asset.ownerUserId,
      uploadedByUserId: asset.uploadedByUserId,
      provider: "cloudflare_stream" as const,
      providerAssetId: asset.providerAssetId,
      ingestStatus: "ready" as const,
      playbackHlsUrl: asset.playbackHlsUrl,
      playbackDashUrl: asset.playbackDashUrl,
      downloadUrl: null,
      previewUrl: asset.previewUrl,
      thumbnailUrl: asset.thumbnailUrl,
      metadataJson: stringifyJson({
        seeded: true,
        storage: "cloudflare_stream",
      }),
      createdAt,
    };
  }

  return {
    id: asset.id,
    kind: asset.kind,
    title: asset.title,
    description: asset.description,
    sourceUrl: localMediaUrl(asset.relativePath),
    durationMs: asset.durationMs,
    ownerUserId: asset.ownerUserId,
    uploadedByUserId: asset.uploadedByUserId,
    provider: "external_url" as const,
    providerAssetId: null,
    ingestStatus: "ready" as const,
    playbackHlsUrl: null,
    playbackDashUrl: null,
    downloadUrl: localMediaUrl(asset.relativePath),
    previewUrl: localMediaUrl(asset.relativePath),
    thumbnailUrl: localMediaUrl(asset.thumbnailPath),
    metadataJson: stringifyJson({
      seeded: true,
      relativePath: asset.relativePath,
      storage: "local",
    }),
    createdAt,
  };
};

const shouldSeedWaveform = (asset: MockCatalogVideoAsset | undefined) =>
  asset?.storage !== "cloudflare_stream";

export const resetAndSeedDatabase = () => {
  const now = new Date().toISOString();

  db.transaction((tx) => {
    tx.delete(exportJobs).run();
    tx.delete(videoViews).run();
    tx.delete(timelineSnapshots).run();
    tx.delete(editorSessions).run();
    tx.delete(videoClips).run();
    tx.delete(adMarkers).run();
    tx.delete(waveforms).run();
    tx.delete(adVideoAssets).run();
    tx.delete(ads).run();
    tx.delete(podcastEpisodes).run();
    tx.delete(videoAssets).run();
    tx.delete(podcasts).run();
    tx.delete(sources).run();
    tx.delete(users).run();

    tx.insert(users)
      .values(
        mockCatalog.users.map((user) => ({
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          createdAt: now,
        })),
      )
      .run();

    tx.insert(podcasts)
      .values(
        mockCatalog.podcasts.map((podcast) => ({
          id: podcast.id,
          name: podcast.name,
          slug: podcast.slug,
          description: podcast.description,
          coverImageUrl: localMediaUrl(podcast.coverPath),
          ownerUserId: podcast.ownerUserId,
          createdAt: now,
        })),
      )
      .run();

    tx.insert(sources)
      .values(
        mockCatalog.sources.map((source) => ({
          id: source.id,
          name: source.name,
          description: source.description,
          createdAt: now,
        })),
      )
      .run();

    tx.insert(videoAssets)
      .values(
        mockCatalog.videoAssets.map((asset) => buildSeededVideoAssetRow(asset, now)),
      )
      .run();

    tx.insert(podcastEpisodes)
      .values(
        mockCatalog.episodes.map((episode) => ({
          id: episode.id,
          podcastId: episode.podcastId,
          title: episode.title,
          description: episode.description,
          episodeNumber: episode.episodeNumber,
          publishedAt: episode.publishedAt,
          thumbnailUrl: localMediaUrl(episode.thumbnailPath),
          durationMs: episode.durationMs,
          status: episode.status,
          ownerUserId: episode.ownerUserId,
          mainVideoAssetId: episode.mainVideoAssetId,
          createdAt: now,
        })),
      )
      .run();

    tx.insert(ads)
      .values(
        mockCatalog.ads.map((ad) => ({
          id: ad.id,
          sourceId: ad.sourceId,
          podcastId: ad.podcastId,
          primaryVideoAssetId: ad.primaryVideoAssetId,
          title: ad.title,
          description: ad.description,
          brand: ad.brand,
          campaign: ad.campaign,
          status: ad.status,
          ownerUserId: ad.ownerUserId,
          createdAt: now,
        })),
      )
      .run();

    tx.insert(adVideoAssets)
      .values(
        mockCatalog.ads.flatMap((ad) =>
          ad.assets.map((assetLink) => ({
            id: `ad_asset_${randomUUID()}`,
            adId: ad.id,
            videoAssetId: assetLink.videoAssetId,
            label: assetLink.label,
            isPrimary: assetLink.isPrimary,
            sortOrder: assetLink.sortOrder,
            createdAt: now,
          })),
        ),
      )
      .run();

    tx.insert(adMarkers)
      .values(
        mockCatalog.markers.map((marker) => ({
          id: marker.id,
          episodeId: marker.episodeId,
          kind: marker.kind,
          timeMs: marker.timeMs,
          staticAdId: marker.staticAdId ?? null,
          abAdIdsJson: stringifyJson(marker.abAdIds ?? null),
          autoPoolTag: marker.autoPoolTag ?? null,
          createdAt: now,
          updatedAt: now,
        })),
      )
      .run();

    const videoAssetById = new Map(
      mockCatalog.videoAssets.map((asset) => [asset.id, asset]),
    );
    const waveformRows = mockCatalog.episodes
      .filter((episode) => shouldSeedWaveform(videoAssetById.get(episode.mainVideoAssetId)))
      .map((episode) => {
        const durationSeconds = Math.max(1, Math.ceil(episode.durationMs / 1000));
        const countValue = durationSeconds * DEFAULT_WAVEFORM_SAMPLES_PER_SECOND;

        return {
          videoAssetId: episode.mainVideoAssetId,
          durationMs: episode.durationMs,
          samplesJson: stringifyJson(
            createMockSamples(countValue, hashAsset(episode.mainVideoAssetId)),
          ),
          samplesPerSecond: DEFAULT_WAVEFORM_SAMPLES_PER_SECOND,
          updatedAt: now,
        };
      });

    if (waveformRows.length > 0) {
      tx.insert(waveforms).values(waveformRows).run();
    }
  });
};

export const seedDatabaseIfEmpty = () => {
  const existingUsers = db.select({ value: count() }).from(users).get();
  if ((existingUsers?.value ?? 0) > 0) return;

  resetAndSeedDatabase();
};
