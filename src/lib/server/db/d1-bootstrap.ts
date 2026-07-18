import "server-only";
import { drizzle } from "drizzle-orm/d1";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { stringifyJson } from "./json";
import { mockCatalog, type MockCatalogVideoAsset } from "./mock-catalog";
import {
  adMarkers,
  adVideoAssets,
  ads,
  podcasts,
  podcastEpisodes,
  sources,
  users,
  videoAssets,
  waveforms,
} from "./schema";
import * as schema from "./schema";

type D1Db = ReturnType<typeof drizzle<typeof schema>>;

const DEFAULT_WAVEFORM_SAMPLES_PER_SECOND = 3;

const createMockSamples = (count: number, seed = 1) => {
  const rand = (index: number) => {
    const x = Math.sin((index + 1) * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  return Array.from({ length: count }, (_, index) => {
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

const staticMediaUrl = (relativePath: string) =>
  `/seed/${relativePath.split("/").map(encodeURIComponent).join("/")}`;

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
      metadataJson: stringifyJson({ seeded: true, storage: "cloudflare_stream" }),
      createdAt,
    };
  }
  return {
    id: asset.id,
    kind: asset.kind,
    title: asset.title,
    description: asset.description,
    sourceUrl: staticMediaUrl(asset.relativePath),
    durationMs: asset.durationMs,
    ownerUserId: asset.ownerUserId,
    uploadedByUserId: asset.uploadedByUserId,
    provider: "external_url" as const,
    providerAssetId: null,
    ingestStatus: "ready" as const,
    playbackHlsUrl: null,
    playbackDashUrl: null,
    downloadUrl: staticMediaUrl(asset.relativePath),
    previewUrl: staticMediaUrl(asset.relativePath),
    thumbnailUrl: staticMediaUrl(asset.thumbnailPath),
    metadataJson: stringifyJson({ seeded: true, storage: "local" }),
    createdAt,
  };
};

let seedPromise: Promise<void> | null = null;

const seedD1Database = async (db: D1Db) => {
  const now = new Date().toISOString();

  await db.insert(users).values(
    mockCatalog.users.map((u) => ({
      id: u.id, name: u.name, email: u.email, role: u.role, createdAt: now,
    })),
  ).run();

  await db.insert(podcasts).values(
    mockCatalog.podcasts.map((p) => ({
      id: p.id, name: p.name, slug: p.slug, description: p.description,
      coverImageUrl: staticMediaUrl(p.coverPath), ownerUserId: p.ownerUserId, createdAt: now,
    })),
  ).run();

  await db.insert(sources).values(
    mockCatalog.sources.map((s) => ({
      id: s.id, name: s.name, description: s.description, createdAt: now,
    })),
  ).run();

  await db.insert(videoAssets).values(
    mockCatalog.videoAssets.map((a) => buildSeededVideoAssetRow(a, now)),
  ).run();

  await db.insert(podcastEpisodes).values(
    mockCatalog.episodes.map((e) => ({
      id: e.id, podcastId: e.podcastId, title: e.title, description: e.description,
      episodeNumber: e.episodeNumber, publishedAt: e.publishedAt,
      thumbnailUrl: staticMediaUrl(e.thumbnailPath), durationMs: e.durationMs,
      status: e.status, ownerUserId: e.ownerUserId,
      mainVideoAssetId: e.mainVideoAssetId, createdAt: now,
    })),
  ).run();

  await db.insert(ads).values(
    mockCatalog.ads.map((a) => ({
      id: a.id, sourceId: a.sourceId, podcastId: a.podcastId,
      primaryVideoAssetId: a.primaryVideoAssetId, title: a.title,
      description: a.description, brand: a.brand, campaign: a.campaign,
      status: a.status, ownerUserId: a.ownerUserId, createdAt: now,
    })),
  ).run();

  const { randomUUID } = crypto;
  await db.insert(adVideoAssets).values(
    mockCatalog.ads.flatMap((ad) =>
      ad.assets.map((link) => ({
        id: `ad_asset_${randomUUID()}`, adId: ad.id,
        videoAssetId: link.videoAssetId, label: link.label,
        isPrimary: link.isPrimary, sortOrder: link.sortOrder, createdAt: now,
      })),
    ),
  ).run();

  await db.insert(adMarkers).values(
    mockCatalog.markers.map((m) => ({
      id: m.id, episodeId: m.episodeId, kind: m.kind, timeMs: m.timeMs,
      staticAdId: m.staticAdId ?? null,
      abAdIdsJson: stringifyJson(m.abAdIds ?? null),
      autoPoolTag: m.autoPoolTag ?? null, createdAt: now, updatedAt: now,
    })),
  ).run();

  // Seed synthetic waveforms for non-Cloudflare-Stream assets.
  const videoAssetById = new Map(mockCatalog.videoAssets.map((a) => [a.id, a]));
  const waveformRows = mockCatalog.episodes
    .filter((e) => videoAssetById.get(e.mainVideoAssetId)?.storage !== "cloudflare_stream")
    .map((e) => {
      const durationSeconds = Math.max(1, Math.ceil(e.durationMs / 1000));
      return {
        videoAssetId: e.mainVideoAssetId,
        durationMs: e.durationMs,
        samplesJson: stringifyJson(
          createMockSamples(durationSeconds * DEFAULT_WAVEFORM_SAMPLES_PER_SECOND, hashAsset(e.mainVideoAssetId)),
        ),
        samplesPerSecond: DEFAULT_WAVEFORM_SAMPLES_PER_SECOND,
        updatedAt: now,
      };
    });
  if (waveformRows.length > 0) {
    await db.insert(waveforms).values(waveformRows).run();
  }
};

export const ensureD1Seeded = async () => {
  if (!seedPromise) {
    seedPromise = (async () => {
      const { env } = getCloudflareContext();
      const db = drizzle(env.DB, { schema });

      // Check if already seeded by looking for any users.
      const existing = await db.select().from(users).limit(1).all();
      if (existing.length > 0) return;

      await seedD1Database(db);
    })();
  }
  await seedPromise;
};
