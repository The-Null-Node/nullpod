import generatedStreamVideoAssets from "./generated-stream-video-assets.json";
import { videoAssetSeedBase } from "./video-asset-seed-base";

type LocalCatalogVideoAsset = {
  id: string;
  kind: "podcast" | "ad";
  title: string;
  description: string;
  relativePath: string;
  thumbnailPath: string;
  ownerUserId: string;
  uploadedByUserId: string;
  durationMs: number;
  storage?: "local";
};

type CloudflareCatalogVideoAsset = {
  id: string;
  kind: "podcast" | "ad";
  title: string;
  description: string;
  ownerUserId: string;
  uploadedByUserId: string;
  durationMs: number;
  storage: "cloudflare_stream";
  providerAssetId: string;
  playbackHlsUrl: string;
  playbackDashUrl: string;
  previewUrl: string;
  thumbnailUrl: string;
};

export type MockCatalogVideoAsset =
  | LocalCatalogVideoAsset
  | CloudflareCatalogVideoAsset;

type GeneratedStreamVideoAsset = Pick<
  CloudflareCatalogVideoAsset,
  | "id"
  | "durationMs"
  | "storage"
  | "providerAssetId"
  | "playbackHlsUrl"
  | "playbackDashUrl"
  | "thumbnailUrl"
  | "previewUrl"
>;

const generatedStreamVideoAssetById = new Map(
  (generatedStreamVideoAssets as GeneratedStreamVideoAsset[]).map((asset) => [
    asset.id,
    asset,
  ]),
);

const buildCloudflareCatalogVideoAsset = (
  baseAsset: (typeof videoAssetSeedBase)[number],
): CloudflareCatalogVideoAsset => {
  const generatedAsset = generatedStreamVideoAssetById.get(baseAsset.id);
  if (!generatedAsset) {
    throw new Error(
      `Missing generated Stream asset metadata for ${baseAsset.id}. Run npm run cf:stream:seed first.`,
    );
  }

  return {
    ...baseAsset,
    ...generatedAsset,
  };
};

export const mockCatalog = {
  users: [
    {
      id: "u_emma",
      name: "Emma Warren",
      email: "emma@vidpod.dev",
      role: "admin" as const,
      avatarPath: "avatars/emma.jpg",
    },
    {
      id: "u_denis",
      name: "Denis Loginoff",
      email: "denis@vidpod.dev",
      role: "editor" as const,
      avatarPath: "avatars/denis.jpg",
    },
  ],
  podcasts: [
    {
      id: "pod_diary_ceo",
      name: "The Diary Of A CEO",
      slug: "the-diary-of-a-ceo",
      description: "Seeded mock podcast catalog for the ads workspace.",
      coverPath: "covers/podcast-cover.jpg",
      ownerUserId: "u_emma",
    },
  ],
  sources: [
    {
      id: "src_eight_sleep",
      name: "Eight Sleep",
      description: "Primary sponsor source for sleep-tech campaigns.",
    },
    {
      id: "src_brilliant",
      name: "Brilliant",
      description: "Education sponsor source for science campaigns.",
    },
    {
      id: "src_ag1",
      name: "AG1",
      description: "Wellness sponsor source for routine-driven campaigns.",
    },
  ],
  videoAssets: videoAssetSeedBase.map(
    buildCloudflareCatalogVideoAsset,
  ) satisfies MockCatalogVideoAsset[],
  episodes: [
    {
      id: "ep_503",
      podcastId: "pod_diary_ceo",
      title: "The Longevity Expert: The Truth About Ozempic",
      description: "Seed episode for the real ads editor workflow.",
      episodeNumber: 503,
      publishedAt: "2024-04-12T00:00:00.000Z",
      thumbnailPath: "thumbs/ep-503.jpg",
      ownerUserId: "u_emma",
      mainVideoAssetId: "va_ep_503",
      durationMs: 6_236_700,
      status: "published" as const,
    },
  ],
  ads: [
    {
      id: "ad_es_pod3",
      sourceId: "src_eight_sleep",
      podcastId: "pod_diary_ceo",
      title: "Eight Sleep Pod 5 launch",
      description: "Sleep optimization ad with Pod 5 focus.",
      brand: "Eight Sleep",
      campaign: "Pod 5",
      ownerUserId: "u_emma",
      status: "active" as const,
      primaryVideoAssetId: "va_ad_es_1",
      assets: [
        {
          videoAssetId: "va_ad_es_1",
          label: "primary",
          isPrimary: true,
          sortOrder: 0,
        },
      ],
    },
    {
      id: "ad_br_bio",
      sourceId: "src_brilliant",
      podcastId: "pod_diary_ceo",
      title: "Brilliant Biology",
      description: "Education ad focused on biology learning.",
      brand: "Brilliant",
      campaign: "Biology",
      ownerUserId: "u_emma",
      status: "active" as const,
      primaryVideoAssetId: "va_ad_br_1",
      assets: [
        {
          videoAssetId: "va_ad_br_1",
          label: "primary",
          isPrimary: true,
          sortOrder: 0,
        },
      ],
    },
    {
      id: "ad_ag1_routine",
      sourceId: "src_ag1",
      podcastId: "pod_diary_ceo",
      title: "AG1 Morning Routine",
      description: "Wellness ad focused on consistent daily habits.",
      brand: "AG1",
      campaign: "Morning Routine",
      ownerUserId: "u_emma",
      status: "paused" as const,
      primaryVideoAssetId: "va_ad_ag1_1",
      assets: [
        {
          videoAssetId: "va_ad_ag1_1",
          label: "primary",
          isPrimary: true,
          sortOrder: 0,
        },
      ],
    },
  ],
  markers: [
    {
      id: "m_1",
      episodeId: "ep_503",
      kind: "auto" as const,
      timeMs: 30_000,
      autoPoolTag: "default",
    },
    {
      id: "m_2",
      episodeId: "ep_503",
      kind: "static" as const,
      timeMs: 320_000,
      staticAdId: "ad_es_pod3",
    },
    {
      id: "m_3",
      episodeId: "ep_503",
      kind: "a_b" as const,
      timeMs: 495_000,
      abAdIds: ["ad_es_pod3", "ad_br_bio"],
    },
  ],
};
