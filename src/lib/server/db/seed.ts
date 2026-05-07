import { count } from "drizzle-orm";
import { db } from "./client";
import { stringifyJson } from "./json";
import {
  adMarkers,
  ads,
  podcastEpisodes,
  sources,
  users,
  videoAssets,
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

export const seedDatabaseIfEmpty = () => {
  const existingUsers = db.select({ value: count() }).from(users).get();
  if ((existingUsers?.value ?? 0) > 0) return;

  const now = new Date().toISOString();

  db.transaction((tx) => {
    tx.insert(users).values([
      {
        id: "u_1",
        name: "Emma Warren",
        email: "emma@vidpod.dev",
        role: "admin",
        createdAt: now,
      },
      {
        id: "u_2",
        name: "Denis Loginoff",
        email: "denis@vidpod.dev",
        role: "editor",
        createdAt: now,
      },
    ]).run();

    tx.insert(sources).values([
      {
        id: "src_eight_sleep",
        name: "Eight Sleep",
        description: "Primary sponsor source for sleep-tech campaigns.",
        createdAt: now,
      },
      {
        id: "src_brilliant",
        name: "Brilliant",
        description: "Education sponsor source for science campaigns.",
        createdAt: now,
      },
    ]).run();

    tx.insert(videoAssets).values([
      {
        id: "v_episode_1",
        kind: "podcast",
        title: "Episode 503 - Longevity Expert",
        description: "Main podcast source video for the episode.",
        sourceUrl:
          "https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4",
        durationMs: 3_600_000,
        ownerUserId: "u_1",
        uploadedByUserId: "u_2",
        provider: "external_url",
        providerAssetId: null,
        ingestStatus: "ready",
        playbackHlsUrl: null,
        playbackDashUrl: null,
        downloadUrl: null,
        previewUrl: null,
        thumbnailUrl: "/window.svg",
        metadataJson: stringifyJson({ title: "Episode 503" }),
        createdAt: now,
      },
      {
        id: "va_ad_1",
        kind: "ad",
        title: "Eight Sleep Q4 Pod 3 - v1",
        description: "Primary ad creative for the Eight Sleep campaign.",
        sourceUrl:
          "https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4",
        durationMs: 45_000,
        ownerUserId: "u_1",
        uploadedByUserId: "u_2",
        provider: "external_url",
        providerAssetId: null,
        ingestStatus: "ready",
        playbackHlsUrl: null,
        playbackDashUrl: null,
        downloadUrl: null,
        previewUrl: null,
        thumbnailUrl: "/globe.svg",
        metadataJson: stringifyJson({ adId: "ad_1" }),
        createdAt: now,
      },
      {
        id: "va_ad_2",
        kind: "ad",
        title: "Brilliant Biology",
        description: "Primary ad creative for the Brilliant biology spot.",
        sourceUrl:
          "https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
        durationMs: 30_000,
        ownerUserId: "u_1",
        uploadedByUserId: "u_1",
        provider: "external_url",
        providerAssetId: null,
        ingestStatus: "ready",
        playbackHlsUrl: null,
        playbackDashUrl: null,
        downloadUrl: null,
        previewUrl: null,
        thumbnailUrl: "/file.svg",
        metadataJson: stringifyJson({ adId: "ad_2" }),
        createdAt: now,
      },
    ]).run();

    tx.insert(ads).values([
      {
        id: "ad_1",
        sourceId: "src_eight_sleep",
        primaryVideoAssetId: "va_ad_1",
        title: "Eight Sleep Q4 Pod 3 - v1",
        description: "Sleep optimization ad with Pod 3 focus.",
        brand: "Eight Sleep",
        campaign: "Pod 3",
        status: "active",
        ownerUserId: "u_1",
        createdAt: now,
      },
      {
        id: "ad_2",
        sourceId: "src_brilliant",
        primaryVideoAssetId: "va_ad_2",
        title: "Brilliant Biology",
        description: "Education ad focused on biology learning.",
        brand: "Brilliant",
        campaign: "Biology",
        status: "active",
        ownerUserId: "u_1",
        createdAt: now,
      },
    ]).run();

    tx.insert(podcastEpisodes).values([
      {
        id: "ep_503",
        title: "The Longevity Expert: The Truth About Ozempic",
        description: "Seed podcast episode for the ads workspace.",
        publishedAt: "2024-04-12T00:00:00.000Z",
        ownerUserId: "u_1",
        mainVideoAssetId: "v_episode_1",
        createdAt: now,
      },
    ]).run();

    tx.insert(adMarkers).values([
      {
        id: "m_1",
        episodeId: "ep_503",
        kind: "auto",
        timeMs: 30_000,
        staticAdId: null,
        abAdIdsJson: null,
        autoPoolTag: "default",
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "m_2",
        episodeId: "ep_503",
        kind: "static",
        timeMs: 320_000,
        staticAdId: "ad_1",
        abAdIdsJson: null,
        autoPoolTag: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: "m_3",
        episodeId: "ep_503",
        kind: "a_b",
        timeMs: 495_000,
        staticAdId: null,
        abAdIdsJson: stringifyJson(["ad_1", "ad_2"]),
        autoPoolTag: null,
        createdAt: now,
        updatedAt: now,
      },
    ]).run();

    const episodeAssetId = "v_episode_1";
    const durationMs = 3_600_000;
    const durationSeconds = Math.max(1, Math.ceil(durationMs / 1000));
    const countValue = durationSeconds * DEFAULT_WAVEFORM_SAMPLES_PER_SECOND;

    tx.insert(waveforms).values([
      {
        videoAssetId: episodeAssetId,
        durationMs,
        samplesJson: stringifyJson(
          createMockSamples(countValue, hashAsset(episodeAssetId)),
        ),
        samplesPerSecond: DEFAULT_WAVEFORM_SAMPLES_PER_SECOND,
        updatedAt: now,
      },
    ]).run();
  });
};
