import { and, asc, desc, eq, max } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import type {
  Ad,
  AdAsset,
  AdLibraryItem,
  AdVideoAssetLink,
  AdMarker,
  AssetLibraryItem,
  EditorSession,
  EpisodeLibraryItem,
  ExportJob,
  Podcast,
  PodcastEpisode,
  PodcastLibraryItem,
  Source,
  TimelineSnapshot,
  VideoAsset,
  VideoClip,
  VideoView,
  WaveformData,
} from "@/types/domain";
import { ensureDatabaseReady } from "./db/bootstrap";
import { db } from "./db/client";
import { parseJson, stringifyJson } from "./db/json";
import {
  adVideoAssets,
  adMarkers,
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
} from "./db/schema";
import type {
  CreateAdInput,
  CreateAdVideoAssetLinkInput,
  CreateEpisodeInput,
  CreateExportJobInput,
  CreatePodcastInput,
  CreateSourceInput,
  CreateTimelineSnapshotInput,
  CreateUserInput,
  CreateVideoAssetInput,
  CreateVideoViewInput,
  DataStore,
  SaveEditorSessionInput,
  UpdateExportJobInput,
  UpdateVideoAssetInput,
} from "./data-store";

const asPodcast = (row: typeof podcasts.$inferSelect): Podcast => ({
  id: row.id,
  name: row.name,
  slug: row.slug,
  description: row.description ?? null,
  coverImageUrl: row.coverImageUrl ?? null,
  ownerUserId: row.ownerUserId,
  createdAt: row.createdAt,
});

const asAd = (row: typeof ads.$inferSelect): Ad => ({
  id: row.id,
  sourceId: row.sourceId,
  podcastId: row.podcastId ?? null,
  primaryVideoAssetId: row.primaryVideoAssetId ?? null,
  title: row.title,
  description: row.description ?? null,
  brand: row.brand,
  campaign: row.campaign,
  status: row.status,
  ownerUserId: row.ownerUserId,
  createdAt: row.createdAt,
});

const asEpisode = (row: typeof podcastEpisodes.$inferSelect): PodcastEpisode => ({
  id: row.id,
  podcastId: row.podcastId ?? null,
  title: row.title,
  description: row.description ?? null,
  episodeNumber: row.episodeNumber ?? null,
  publishedAt: row.publishedAt ?? null,
  thumbnailUrl: row.thumbnailUrl ?? null,
  durationMs: row.durationMs,
  status: row.status,
  ownerUserId: row.ownerUserId,
  mainVideoAssetId: row.mainVideoAssetId,
  createdAt: row.createdAt,
});

const asAdVideoAssetLink = (
  row: typeof adVideoAssets.$inferSelect,
): AdVideoAssetLink => ({
  id: row.id,
  adId: row.adId,
  videoAssetId: row.videoAssetId,
  label: row.label ?? null,
  isPrimary: row.isPrimary,
  sortOrder: row.sortOrder,
  createdAt: row.createdAt,
});

const asVideoAsset = (row: typeof videoAssets.$inferSelect): VideoAsset => {
  const streamUrl =
    row.playbackHlsUrl ?? row.sourceUrl ?? row.downloadUrl ?? row.previewUrl ?? "";

  return {
    id: row.id,
    kind: row.kind,
    title: row.title,
    description: row.description ?? null,
    sourceUrl: row.sourceUrl ?? null,
    durationMs: row.durationMs,
    streamUrl,
    playbackHlsUrl: row.playbackHlsUrl ?? null,
    playbackDashUrl: row.playbackDashUrl ?? null,
    downloadUrl: row.downloadUrl ?? null,
    previewUrl: row.previewUrl ?? null,
    thumbnailUrl: row.thumbnailUrl ?? "/window.svg",
    ownerUserId: row.ownerUserId,
    uploadedByUserId: row.uploadedByUserId,
    provider: row.provider,
    providerAssetId: row.providerAssetId ?? null,
    ingestStatus: row.ingestStatus,
    metadata: parseJson<Record<string, unknown> | null>(row.metadataJson, null),
    createdAt: row.createdAt,
  };
};

const asMarker = (row: typeof adMarkers.$inferSelect): AdMarker => ({
  id: row.id,
  episodeId: row.episodeId,
  kind: row.kind,
  timeMs: row.timeMs,
  staticAdId: row.staticAdId ?? undefined,
  abAdIds: parseJson<string[] | undefined>(row.abAdIdsJson, undefined),
  autoPoolTag: row.autoPoolTag ?? undefined,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const asWaveform = (row: typeof waveforms.$inferSelect): WaveformData => ({
  assetId: row.videoAssetId,
  durationMs: row.durationMs,
  samples: parseJson<number[]>(row.samplesJson, []),
  samplesPerSecond: row.samplesPerSecond,
});

const asEditorSession = (row: typeof editorSessions.$inferSelect): EditorSession => ({
  id: row.id,
  episodeId: row.episodeId,
  userId: row.userId,
  draftState: parseJson(row.draftStateJson, { markers: [] }),
  playheadMs: row.playheadMs,
  zoom: row.zoom,
  timelineScale: row.timelineScale,
  updatedAt: row.updatedAt,
});

const asTimelineSnapshot = (
  row: typeof timelineSnapshots.$inferSelect,
): TimelineSnapshot => ({
  id: row.id,
  episodeId: row.episodeId,
  version: row.version,
  state: parseJson(row.stateJson, { markers: [] }),
  createdByUserId: row.createdByUserId,
  createdAt: row.createdAt,
});

const asVideoView = (row: typeof videoViews.$inferSelect): VideoView => ({
  id: row.id,
  episodeId: row.episodeId,
  snapshotId: row.snapshotId,
  outputVideoAssetId: row.outputVideoAssetId ?? null,
  status: row.status,
  manifestUrl: row.manifestUrl ?? null,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const asExportJob = (row: typeof exportJobs.$inferSelect): ExportJob => ({
  id: row.id,
  episodeId: row.episodeId,
  snapshotId: row.snapshotId,
  viewId: row.viewId ?? null,
  status: row.status,
  progressPct: row.progressPct,
  error: row.error ?? null,
  log: row.log ?? null,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  startedAt: row.startedAt ?? null,
  finishedAt: row.finishedAt ?? null,
});

export class SqliteDataStore implements DataStore {
  private async ready() {
    await ensureDatabaseReady();
  }

  async getCurrentUser() {
    await this.ready();
    const row = db.select().from(users).orderBy(asc(users.createdAt)).get();
    if (!row) throw new Error("No users seeded");
    return row;
  }

  async getUsers() {
    await this.ready();
    return db.select().from(users).orderBy(asc(users.createdAt)).all();
  }

  async createUser(input: CreateUserInput) {
    await this.ready();
    db.insert(users).values(input).run();
    const created = db.select().from(users).where(eq(users.id, input.id)).get();
    if (!created) throw new Error("Failed to create user");
    return created;
  }

  async getSources() {
    await this.ready();
    return db.select().from(sources).orderBy(asc(sources.name)).all() as Source[];
  }

  async createSource(input: CreateSourceInput) {
    await this.ready();
    db.insert(sources)
      .values({
        id: input.id,
        name: input.name,
        description: input.description ?? null,
        createdAt: input.createdAt,
      })
      .run();
    const created = db.select().from(sources).where(eq(sources.id, input.id)).get();
    if (!created) throw new Error("Failed to create source");
    return created as Source;
  }

  async getPodcasts() {
    await this.ready();
    return db.select().from(podcasts).orderBy(asc(podcasts.name)).all().map(asPodcast);
  }

  async getPodcastById(id: string) {
    await this.ready();
    const row = db.select().from(podcasts).where(eq(podcasts.id, id)).get();
    return row ? asPodcast(row) : null;
  }

  async createPodcast(input: CreatePodcastInput) {
    await this.ready();
    db.insert(podcasts)
      .values({
        id: input.id,
        name: input.name,
        slug: input.slug,
        description: input.description ?? null,
        coverImageUrl: input.coverImageUrl ?? null,
        ownerUserId: input.ownerUserId,
        createdAt: input.createdAt,
      })
      .run();
    const created = db.select().from(podcasts).where(eq(podcasts.id, input.id)).get();
    if (!created) throw new Error("Failed to create podcast");
    return asPodcast(created);
  }

  async getAds() {
    await this.ready();
    return db.select().from(ads).orderBy(asc(ads.createdAt)).all().map(asAd);
  }

  async createAd(input: CreateAdInput) {
    await this.ready();
    db.insert(ads)
      .values({
        id: input.id,
        sourceId: input.sourceId,
        podcastId: input.podcastId ?? null,
        primaryVideoAssetId: input.primaryVideoAssetId ?? null,
        title: input.title,
        description: input.description ?? null,
        brand: input.brand,
        campaign: input.campaign,
        status: input.status ?? "active",
        ownerUserId: input.ownerUserId,
        createdAt: input.createdAt,
      })
      .run();
    const created = db.select().from(ads).where(eq(ads.id, input.id)).get();
    if (!created) throw new Error("Failed to create ad");
    return asAd(created);
  }

  async getAdAssets() {
    await this.ready();
    const rows = db
      .select({ ad: ads, asset: videoAssets })
      .from(ads)
      .leftJoin(videoAssets, eq(ads.primaryVideoAssetId, videoAssets.id))
      .orderBy(asc(ads.createdAt))
      .all();

    return rows.map(({ ad, asset }) => {
      const normalizedAsset = asset ? asVideoAsset(asset) : null;

        return {
          id: ad.id,
          videoAssetId: asset?.id ?? null,
          sourceId: ad.sourceId,
          podcastId: ad.podcastId ?? null,
          type: "ad",
          title: ad.title,
        description: ad.description ?? null,
        brand: ad.brand,
        campaign: ad.campaign,
        status: ad.status,
        durationMs: normalizedAsset?.durationMs ?? 0,
        sourceUrl: normalizedAsset?.sourceUrl ?? null,
        streamUrl: normalizedAsset?.streamUrl ?? "",
        playbackHlsUrl: normalizedAsset?.playbackHlsUrl ?? null,
        playbackDashUrl: normalizedAsset?.playbackDashUrl ?? null,
        downloadUrl: normalizedAsset?.downloadUrl ?? null,
        previewUrl: normalizedAsset?.previewUrl ?? null,
        thumbnailUrl: normalizedAsset?.thumbnailUrl ?? "/globe.svg",
        ownerUserId: normalizedAsset?.ownerUserId ?? ad.ownerUserId,
        uploadedByUserId:
          normalizedAsset?.uploadedByUserId ?? ad.ownerUserId,
        provider: normalizedAsset?.provider ?? "external_url",
        providerAssetId: normalizedAsset?.providerAssetId ?? null,
        ingestStatus: normalizedAsset?.ingestStatus ?? "ready",
        metadata: normalizedAsset?.metadata ?? null,
          createdAt: normalizedAsset?.createdAt ?? ad.createdAt,
        } satisfies AdAsset;
      });
  }

  async listAdVideoAssetLinks(adId?: string) {
    await this.ready();
    const rows = adId
      ? db
          .select()
          .from(adVideoAssets)
          .where(eq(adVideoAssets.adId, adId))
          .orderBy(asc(adVideoAssets.sortOrder), asc(adVideoAssets.createdAt))
          .all()
      : db
          .select()
          .from(adVideoAssets)
          .orderBy(asc(adVideoAssets.sortOrder), asc(adVideoAssets.createdAt))
          .all();
    return rows.map(asAdVideoAssetLink);
  }

  async attachAssetToAd(input: CreateAdVideoAssetLinkInput) {
    await this.ready();
    const id = `ad_asset_${randomUUID()}`;
    const now = new Date().toISOString();
    const isPrimary = input.isPrimary ?? false;

    db.transaction((tx) => {
      if (isPrimary) {
        tx.update(adVideoAssets)
          .set({ isPrimary: false })
          .where(eq(adVideoAssets.adId, input.adId))
          .run();
      }

      tx.insert(adVideoAssets)
        .values({
          id,
          adId: input.adId,
          videoAssetId: input.videoAssetId,
          label: input.label ?? null,
          isPrimary,
          sortOrder: input.sortOrder ?? 0,
          createdAt: now,
        })
        .run();

      const existingAd = tx.select().from(ads).where(eq(ads.id, input.adId)).get();
      if (!existingAd) {
        throw new Error(`Ad ${input.adId} not found`);
      }

      if (isPrimary || !existingAd.primaryVideoAssetId) {
        tx.update(ads)
          .set({ primaryVideoAssetId: input.videoAssetId })
          .where(eq(ads.id, input.adId))
          .run();
      }
    });

    const created = db.select().from(adVideoAssets).where(eq(adVideoAssets.id, id)).get();
    if (!created) throw new Error("Failed to attach asset to ad");
    return asAdVideoAssetLink(created);
  }

  async getEpisodes() {
    await this.ready();
    return db
      .select()
      .from(podcastEpisodes)
      .orderBy(desc(podcastEpisodes.publishedAt), asc(podcastEpisodes.createdAt))
      .all()
      .map(asEpisode);
  }

  async getEpisodeById(id: string) {
    await this.ready();
    const row = db
      .select()
      .from(podcastEpisodes)
      .where(eq(podcastEpisodes.id, id))
      .get();
    return row ? asEpisode(row) : null;
  }

  async createEpisode(input: CreateEpisodeInput) {
    await this.ready();
    db.insert(podcastEpisodes)
      .values({
        id: input.id,
        podcastId: input.podcastId ?? null,
        title: input.title,
        description: input.description ?? null,
        episodeNumber: input.episodeNumber ?? null,
        publishedAt: input.publishedAt ?? null,
        thumbnailUrl: input.thumbnailUrl ?? null,
        durationMs: input.durationMs ?? 0,
        status: input.status ?? "draft",
        ownerUserId: input.ownerUserId,
        mainVideoAssetId: input.mainVideoAssetId,
        createdAt: input.createdAt,
      })
      .run();

    const created = db
      .select()
      .from(podcastEpisodes)
      .where(eq(podcastEpisodes.id, input.id))
      .get();
    if (!created) throw new Error("Failed to create episode");
    return asEpisode(created);
  }

  async getVideoAssets() {
    await this.ready();
    return db.select().from(videoAssets).orderBy(asc(videoAssets.createdAt)).all().map(asVideoAsset);
  }

  async getVideoAssetById(id: string) {
    await this.ready();
    const row = db
      .select()
      .from(videoAssets)
      .where(eq(videoAssets.id, id))
      .get();
    return row ? asVideoAsset(row) : null;
  }

  async createVideoAsset(input: CreateVideoAssetInput) {
    await this.ready();
    db.insert(videoAssets)
      .values({
        id: input.id,
        kind: input.kind,
        title: input.title,
        description: input.description,
        sourceUrl: input.sourceUrl,
        durationMs: input.durationMs,
        ownerUserId: input.ownerUserId,
        uploadedByUserId: input.uploadedByUserId,
        provider: input.provider,
        providerAssetId: input.providerAssetId,
        ingestStatus: input.ingestStatus,
        playbackHlsUrl: input.playbackHlsUrl,
        playbackDashUrl: input.playbackDashUrl,
        downloadUrl: input.downloadUrl,
        previewUrl: input.previewUrl,
        thumbnailUrl: input.thumbnailUrl,
        metadataJson: stringifyJson(input.metadata),
        createdAt: input.createdAt,
      })
      .run();

    const created = await this.getVideoAssetById(input.id);
    if (!created) throw new Error("Failed to create video asset");
    return created;
  }

  async updateVideoAsset(input: UpdateVideoAssetInput) {
    await this.ready();
    const existing = await this.getVideoAssetById(input.id);
    if (!existing) return null;

    db.update(videoAssets)
      .set({
        kind: input.kind ?? existing.kind,
        title: input.title ?? existing.title,
        description: input.description ?? existing.description,
        sourceUrl:
          input.sourceUrl === undefined ? existing.sourceUrl : input.sourceUrl,
        durationMs: input.durationMs ?? existing.durationMs,
        ownerUserId: input.ownerUserId ?? existing.ownerUserId,
        uploadedByUserId: input.uploadedByUserId ?? existing.uploadedByUserId,
        provider: input.provider ?? existing.provider,
        providerAssetId:
          input.providerAssetId === undefined
            ? existing.providerAssetId
            : input.providerAssetId,
        ingestStatus: input.ingestStatus ?? existing.ingestStatus,
        playbackHlsUrl:
          input.playbackHlsUrl === undefined
            ? existing.playbackHlsUrl
            : input.playbackHlsUrl,
        playbackDashUrl:
          input.playbackDashUrl === undefined
            ? existing.playbackDashUrl
            : input.playbackDashUrl,
        downloadUrl:
          input.downloadUrl === undefined
            ? existing.downloadUrl
            : input.downloadUrl,
        previewUrl:
          input.previewUrl === undefined
            ? existing.previewUrl
            : input.previewUrl,
        thumbnailUrl: input.thumbnailUrl ?? existing.thumbnailUrl,
        metadataJson:
          input.metadata === undefined
            ? stringifyJson(existing.metadata)
            : stringifyJson(input.metadata),
      })
      .where(eq(videoAssets.id, input.id))
      .run();

    return this.getVideoAssetById(input.id);
  }

  // The library pages need richer joined DTOs than the editor routes.
  async getAdLibrary() {
    const [allAds, allUsers, allSources, allPodcasts, allAssets, allLinks] = await Promise.all([
      this.getAds(),
      this.getUsers(),
      this.getSources(),
      this.getPodcasts(),
      this.getVideoAssets(),
      this.listAdVideoAssetLinks(),
    ]);
    const fallbackOwner = allUsers[0];
    if (!fallbackOwner) {
      throw new Error("No users seeded");
    }

    const userById = new Map(allUsers.map((user) => [user.id, user]));
    const sourceById = new Map(allSources.map((source) => [source.id, source]));
    const podcastById = new Map(allPodcasts.map((podcast) => [podcast.id, podcast]));
    const assetById = new Map(allAssets.map((asset) => [asset.id, asset]));
    const linksByAdId = new Map<string, AdVideoAssetLink[]>();

    for (const link of allLinks) {
      const bucket = linksByAdId.get(link.adId);
      if (bucket) {
        bucket.push(link);
      } else {
        linksByAdId.set(link.adId, [link]);
      }
    }

    return allAds.map((ad): AdLibraryItem => {
      const links = linksByAdId.get(ad.id) ?? [];
      const primaryLink = links.find((link) => link.isPrimary) ?? links[0];
      const primaryAssetId = ad.primaryVideoAssetId ?? primaryLink?.videoAssetId ?? null;

      return {
        id: ad.id,
        title: ad.title,
        description: ad.description,
        brand: ad.brand,
        campaign: ad.campaign,
        status: ad.status,
        podcast: ad.podcastId ? (podcastById.get(ad.podcastId) ?? null) : null,
        owner: userById.get(ad.ownerUserId) ?? fallbackOwner,
        source: sourceById.get(ad.sourceId) ?? null,
        primaryAsset: primaryAssetId ? (assetById.get(primaryAssetId) ?? null) : null,
        assetCount: Math.max(links.length, primaryAssetId ? 1 : 0),
        createdAt: ad.createdAt,
      };
    });
  }

  async getEpisodeLibrary() {
    const [episodes, usersList, podcastsList, assetsList, markersList] = await Promise.all([
      this.getEpisodes(),
      this.getUsers(),
      this.getPodcasts(),
      this.getVideoAssets(),
      this.getAdMarkers(),
    ]);
    const fallbackOwner = usersList[0];
    if (!fallbackOwner) {
      throw new Error("No users seeded");
    }

    const userById = new Map(usersList.map((user) => [user.id, user]));
    const podcastById = new Map(podcastsList.map((podcast) => [podcast.id, podcast]));
    const assetById = new Map(assetsList.map((asset) => [asset.id, asset]));
    const markerCountByEpisodeId = new Map<string, number>();

    for (const marker of markersList) {
      markerCountByEpisodeId.set(
        marker.episodeId,
        (markerCountByEpisodeId.get(marker.episodeId) ?? 0) + 1,
      );
    }

    return episodes.map((episode): EpisodeLibraryItem => ({
      id: episode.id,
      title: episode.title,
      episodeNumber: episode.episodeNumber,
      publishedAt: episode.publishedAt,
      durationMs: episode.durationMs,
      status: episode.status,
      podcast: episode.podcastId ? (podcastById.get(episode.podcastId) ?? null) : null,
      owner: userById.get(episode.ownerUserId) ?? fallbackOwner,
      mainVideoAsset: assetById.get(episode.mainVideoAssetId) ?? null,
      markerCount: markerCountByEpisodeId.get(episode.id) ?? 0,
    }));
  }

  async getAssetLibrary() {
    const [assetsList, usersList, podcastsList, episodesList, adsList, links] = await Promise.all([
      this.getVideoAssets(),
      this.getUsers(),
      this.getPodcasts(),
      this.getEpisodes(),
      this.getAds(),
      this.listAdVideoAssetLinks(),
    ]);
    const fallbackUser = usersList[0];
    if (!fallbackUser) {
      throw new Error("No users seeded");
    }

    const userById = new Map(usersList.map((user) => [user.id, user]));
    const podcastById = new Map(podcastsList.map((podcast) => [podcast.id, podcast]));
    const episodeByAssetId = new Map(episodesList.map((episode) => [episode.mainVideoAssetId, episode]));
    const adById = new Map(adsList.map((ad) => [ad.id, ad]));
    const adByAssetId = new Map<string, Ad>();

    for (const link of links) {
      const ad = adById.get(link.adId);
      if (ad && !adByAssetId.has(link.videoAssetId)) {
        adByAssetId.set(link.videoAssetId, ad);
      }
    }

    return assetsList.map((asset): AssetLibraryItem => {
      const linkedEpisode = episodeByAssetId.get(asset.id) ?? null;
      const linkedAd = adByAssetId.get(asset.id) ?? null;
      const podcast = linkedEpisode?.podcastId
        ? (podcastById.get(linkedEpisode.podcastId) ?? null)
        : linkedAd?.podcastId
          ? (podcastById.get(linkedAd.podcastId) ?? null)
          : null;

      return {
        id: asset.id,
        title: asset.title,
        kind: asset.kind,
        owner: userById.get(asset.ownerUserId) ?? fallbackUser,
        uploadedBy: userById.get(asset.uploadedByUserId) ?? fallbackUser,
        podcast,
        linkedEpisode,
        linkedAd,
        durationMs: asset.durationMs,
        ingestStatus: asset.ingestStatus,
        thumbnailUrl: asset.thumbnailUrl,
        createdAt: asset.createdAt,
      };
    });
  }

  async getPodcastLibrary() {
    const [podcastsList, usersList, episodesList, adsList] = await Promise.all([
      this.getPodcasts(),
      this.getUsers(),
      this.getEpisodes(),
      this.getAds(),
    ]);
    const fallbackOwner = usersList[0];
    if (!fallbackOwner) {
      throw new Error("No users seeded");
    }

    return podcastsList.map((podcast): PodcastLibraryItem => {
      const episodes = episodesList.filter((episode) => episode.podcastId === podcast.id);
      const podcastAds = adsList.filter((ad) => ad.podcastId === podcast.id);

      return {
        podcast,
        owner: usersList.find((user) => user.id === podcast.ownerUserId) ?? fallbackOwner,
        episodeCount: episodes.length,
        adCount: podcastAds.length,
        latestEpisode:
          episodes
            .slice()
            .sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""))[0] ?? null,
      };
    });
  }

  async getWaveform(assetId: string) {
    await this.ready();
    const row = db
      .select()
      .from(waveforms)
      .where(eq(waveforms.videoAssetId, assetId))
      .get();
    return row ? asWaveform(row) : null;
  }

  async saveWaveform(input: WaveformData) {
    await this.ready();
    const now = new Date().toISOString();

    db.insert(waveforms)
      .values({
        videoAssetId: input.assetId,
        durationMs: input.durationMs,
        samplesJson: stringifyJson(input.samples),
        samplesPerSecond: input.samplesPerSecond,
        updatedAt: now,
      })
      .onConflictDoUpdate({
        target: waveforms.videoAssetId,
        set: {
          durationMs: input.durationMs,
          samplesJson: stringifyJson(input.samples),
          samplesPerSecond: input.samplesPerSecond,
          updatedAt: now,
        },
      })
      .run();

    const saved = await this.getWaveform(input.assetId);
    if (!saved) throw new Error("Failed to save waveform");
    return saved;
  }

  async getAdMarkers(episodeId?: string) {
    await this.ready();
    const query = db.select().from(adMarkers).orderBy(asc(adMarkers.timeMs));
    const rows = episodeId
      ? query.where(eq(adMarkers.episodeId, episodeId)).all()
      : query.all();
    return rows.map(asMarker);
  }

  async createAdMarker(input: Omit<AdMarker, "id">) {
    await this.ready();
    const now = new Date().toISOString();
    const id = `m_${randomUUID()}`;
    db.insert(adMarkers)
      .values({
        id,
        episodeId: input.episodeId,
        kind: input.kind,
        timeMs: input.timeMs,
        staticAdId: input.staticAdId ?? null,
        abAdIdsJson: stringifyJson(input.abAdIds ?? null),
        autoPoolTag: input.autoPoolTag ?? null,
        createdAt: input.createdAt ?? now,
        updatedAt: input.updatedAt ?? now,
      })
      .run();

    const created = db.select().from(adMarkers).where(eq(adMarkers.id, id)).get();
    if (!created) throw new Error("Failed to create ad marker");
    return asMarker(created);
  }

  async replaceAdMarkers(episodeId: string, markers: AdMarker[]) {
    await this.ready();
    const now = new Date().toISOString();
    const nextMarkers = markers
      .slice()
      .sort((left, right) => left.timeMs - right.timeMs || left.id.localeCompare(right.id));
    const incomingIds = new Set(nextMarkers.map((marker) => marker.id));
    const existingRows = db
      .select()
      .from(adMarkers)
      .where(eq(adMarkers.episodeId, episodeId))
      .all();
    const existingById = new Map(existingRows.map((row) => [row.id, row]));

    db.transaction((tx) => {
      for (const existing of existingRows) {
        if (incomingIds.has(existing.id)) continue;

        tx.delete(adMarkers)
          .where(eq(adMarkers.id, existing.id))
          .run();
      }

      for (const marker of nextMarkers) {
        const existing = existingById.get(marker.id);

        if (existing) {
          tx.update(adMarkers)
            .set({
              episodeId,
              kind: marker.kind,
              timeMs: marker.timeMs,
              staticAdId: marker.staticAdId ?? null,
              abAdIdsJson: stringifyJson(marker.abAdIds ?? null),
              autoPoolTag: marker.autoPoolTag ?? null,
              updatedAt: now,
            })
            .where(eq(adMarkers.id, marker.id))
            .run();
          continue;
        }

        tx.insert(adMarkers)
          .values({
            id: marker.id,
            episodeId,
            kind: marker.kind,
            timeMs: marker.timeMs,
            staticAdId: marker.staticAdId ?? null,
            abAdIdsJson: stringifyJson(marker.abAdIds ?? null),
            autoPoolTag: marker.autoPoolTag ?? null,
            createdAt: marker.createdAt ?? now,
            updatedAt: marker.updatedAt ?? now,
          })
          .run();
      }
    });

    return this.getAdMarkers(episodeId);
  }

  async updateAdMarkers(updates: Array<{ id: string; timeMs: number }>) {
    await this.ready();
    const now = new Date().toISOString();

    db.transaction((tx) => {
      for (const update of updates) {
        tx.update(adMarkers)
          .set({
            timeMs: update.timeMs,
            updatedAt: now,
          })
          .where(eq(adMarkers.id, update.id))
          .run();
      }
    });

    return Promise.all(
      updates.map(async ({ id }) => {
        const row = db.select().from(adMarkers).where(eq(adMarkers.id, id)).get();
        if (!row) {
          throw new Error(`Ad marker ${id} not found`);
        }
        return asMarker(row);
      }),
    );
  }

  async updateAdMarker(id: string, input: Partial<AdMarker>) {
    await this.ready();
    const existing = db.select().from(adMarkers).where(eq(adMarkers.id, id)).get();
    if (!existing) return null;

    db.update(adMarkers)
      .set({
        episodeId: input.episodeId ?? existing.episodeId,
        kind: input.kind ?? existing.kind,
        timeMs: input.timeMs ?? existing.timeMs,
        staticAdId:
          input.staticAdId === undefined
            ? existing.staticAdId
            : input.staticAdId,
        abAdIdsJson:
          input.abAdIds === undefined
            ? existing.abAdIdsJson
            : stringifyJson(input.abAdIds),
        autoPoolTag:
          input.autoPoolTag === undefined
            ? existing.autoPoolTag
            : input.autoPoolTag,
        updatedAt: new Date().toISOString(),
      })
      .where(eq(adMarkers.id, id))
      .run();

    const updated = db.select().from(adMarkers).where(eq(adMarkers.id, id)).get();
    return updated ? asMarker(updated) : null;
  }

  async deleteAdMarker(id: string) {
    await this.ready();
    const result = db.delete(adMarkers).where(eq(adMarkers.id, id)).run();
    return result.changes > 0;
  }

  async createVideoClip(input: Omit<VideoClip, "id" | "createdAt">) {
    await this.ready();
    const id = `clip_${randomUUID()}`;
    const createdAt = new Date().toISOString();

    db.insert(videoClips)
      .values({
        id,
        sourceVideoAssetId: input.sourceVideoAssetId,
        adId: input.adId,
        label: input.label,
        startMs: input.startMs,
        endMs: input.endMs,
        providerClipAssetId: input.providerClipAssetId,
        createdByUserId: input.createdByUserId,
        createdAt,
      })
      .run();

    return {
      ...input,
      id,
      createdAt,
    };
  }

  async getEditorSession(episodeId: string, userId: string) {
    await this.ready();
    const row = db
      .select()
      .from(editorSessions)
      .where(and(eq(editorSessions.episodeId, episodeId), eq(editorSessions.userId, userId)))
      .get();

    return row ? asEditorSession(row) : null;
  }

  async saveEditorSession(input: SaveEditorSessionInput) {
    await this.ready();
    const existing = await this.getEditorSession(input.episodeId, input.userId);
    const updatedAt = new Date().toISOString();

    if (existing) {
      db.update(editorSessions)
        .set({
          draftStateJson: stringifyJson(input.draftState),
          playheadMs: input.playheadMs,
          zoom: input.zoom,
          timelineScale: input.timelineScale,
          updatedAt,
        })
        .where(eq(editorSessions.id, existing.id))
        .run();
      const row = db
        .select()
        .from(editorSessions)
        .where(eq(editorSessions.id, existing.id))
        .get();
      if (!row) throw new Error("Failed to update editor session");
      return asEditorSession(row);
    }

    const id = `session_${randomUUID()}`;
    db.insert(editorSessions)
      .values({
        id,
        episodeId: input.episodeId,
        userId: input.userId,
        draftStateJson: stringifyJson(input.draftState),
        playheadMs: input.playheadMs,
        zoom: input.zoom,
        timelineScale: input.timelineScale,
        updatedAt,
      })
      .run();

    const row = db.select().from(editorSessions).where(eq(editorSessions.id, id)).get();
    if (!row) throw new Error("Failed to create editor session");
    return asEditorSession(row);
  }

  async getLatestSnapshot(episodeId: string) {
    await this.ready();
    const row = db
      .select()
      .from(timelineSnapshots)
      .where(eq(timelineSnapshots.episodeId, episodeId))
      .orderBy(desc(timelineSnapshots.version))
      .get();

    return row ? asTimelineSnapshot(row) : null;
  }

  async getSnapshotById(id: string) {
    await this.ready();
    const row = db
      .select()
      .from(timelineSnapshots)
      .where(eq(timelineSnapshots.id, id))
      .get();
    return row ? asTimelineSnapshot(row) : null;
  }

  async listTimelineSnapshots(episodeId: string) {
    await this.ready();
    return db
      .select()
      .from(timelineSnapshots)
      .where(eq(timelineSnapshots.episodeId, episodeId))
      .orderBy(desc(timelineSnapshots.version))
      .all()
      .map(asTimelineSnapshot);
  }

  async createTimelineSnapshot(input: CreateTimelineSnapshotInput) {
    await this.ready();
    const latestVersion = db
      .select({ value: max(timelineSnapshots.version) })
      .from(timelineSnapshots)
      .where(eq(timelineSnapshots.episodeId, input.episodeId))
      .get()?.value;

    const id = `snapshot_${randomUUID()}`;
    const createdAt = new Date().toISOString();
    const version = (latestVersion ?? 0) + 1;

    db.insert(timelineSnapshots)
      .values({
        id,
        episodeId: input.episodeId,
        version,
        stateJson: stringifyJson(input.state),
        createdByUserId: input.userId,
        createdAt,
      })
      .run();

    const row = db
      .select()
      .from(timelineSnapshots)
      .where(eq(timelineSnapshots.id, id))
      .get();
    if (!row) throw new Error("Failed to create snapshot");
    return asTimelineSnapshot(row);
  }

  async createVideoView(input: CreateVideoViewInput) {
    await this.ready();
    const id = `view_${randomUUID()}`;
    const now = new Date().toISOString();
    db.insert(videoViews)
      .values({
        id,
        episodeId: input.episodeId,
        snapshotId: input.snapshotId,
        outputVideoAssetId: input.outputVideoAssetId ?? null,
        status: input.status,
        manifestUrl: input.manifestUrl ?? null,
        createdAt: now,
        updatedAt: now,
      })
      .run();

    const row = db.select().from(videoViews).where(eq(videoViews.id, id)).get();
    if (!row) throw new Error("Failed to create video view");
    return asVideoView(row);
  }

  async updateVideoView(id: string, input: Partial<Omit<VideoView, "id" | "episodeId" | "snapshotId" | "createdAt">>) {
    await this.ready();
    const existing = db.select().from(videoViews).where(eq(videoViews.id, id)).get();
    if (!existing) return null;

    db.update(videoViews)
      .set({
        outputVideoAssetId:
          input.outputVideoAssetId === undefined
            ? existing.outputVideoAssetId
            : input.outputVideoAssetId,
        status: input.status ?? existing.status,
        manifestUrl:
          input.manifestUrl === undefined
            ? existing.manifestUrl
            : input.manifestUrl,
        updatedAt: input.updatedAt ?? new Date().toISOString(),
      })
      .where(eq(videoViews.id, id))
      .run();

    return this.getVideoViewById(id);
  }

  async getVideoViewById(id: string) {
    await this.ready();
    const row = db.select().from(videoViews).where(eq(videoViews.id, id)).get();
    return row ? asVideoView(row) : null;
  }

  async createExportJob(input: CreateExportJobInput) {
    await this.ready();
    const id = `job_${randomUUID()}`;
    const now = new Date().toISOString();

    db.insert(exportJobs)
      .values({
        id,
        episodeId: input.episodeId,
        snapshotId: input.snapshotId,
        viewId: input.viewId ?? null,
        status: input.status ?? "queued",
        progressPct: 0,
        error: null,
        log: null,
        createdAt: now,
        updatedAt: now,
        startedAt: null,
        finishedAt: null,
      })
      .run();

    const row = db.select().from(exportJobs).where(eq(exportJobs.id, id)).get();
    if (!row) throw new Error("Failed to create export job");
    return asExportJob(row);
  }

  async updateExportJob(input: UpdateExportJobInput) {
    await this.ready();
    const existing = db.select().from(exportJobs).where(eq(exportJobs.id, input.id)).get();
    if (!existing) return null;

    db.update(exportJobs)
      .set({
        viewId: input.viewId === undefined ? existing.viewId : input.viewId,
        status: input.status ?? existing.status,
        progressPct: input.progressPct ?? existing.progressPct,
        error: input.error === undefined ? existing.error : input.error,
        log: input.log === undefined ? existing.log : input.log,
        updatedAt: input.updatedAt ?? new Date().toISOString(),
        startedAt:
          input.startedAt === undefined ? existing.startedAt : input.startedAt,
        finishedAt:
          input.finishedAt === undefined ? existing.finishedAt : input.finishedAt,
      })
      .where(eq(exportJobs.id, input.id))
      .run();

    return this.getExportJobById(input.id);
  }

  async getExportJobById(id: string) {
    await this.ready();
    const row = db.select().from(exportJobs).where(eq(exportJobs.id, id)).get();
    return row ? asExportJob(row) : null;
  }

  async listExportJobs(episodeId?: string) {
    await this.ready();
    const rows = episodeId
      ? db
          .select()
          .from(exportJobs)
          .where(eq(exportJobs.episodeId, episodeId))
          .orderBy(desc(exportJobs.createdAt))
          .all()
      : db.select().from(exportJobs).orderBy(desc(exportJobs.createdAt)).all();
    return rows.map(asExportJob);
  }
}
