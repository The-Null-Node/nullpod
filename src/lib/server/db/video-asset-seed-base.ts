export type VideoAssetSeedBase = {
  id: string;
  kind: "podcast" | "ad";
  title: string;
  description: string;
  ownerUserId: string;
  uploadedByUserId: string;
};

export const videoAssetSeedBase = [
  {
    id: "va_ep_503",
    kind: "podcast" as const,
    title: "Null Dispatch 001 master",
    description: "Primary source video for Null Dispatch episode 001.",
    ownerUserId: "u_emma",
    uploadedByUserId: "u_denis",
  },
  {
    id: "va_ad_es_1",
    kind: "ad" as const,
    title: "Signal Labs Sleep System",
    description: "Primary Signal Labs campaign creative.",
    ownerUserId: "u_emma",
    uploadedByUserId: "u_denis",
  },
  {
    id: "va_ad_br_1",
    kind: "ad" as const,
    title: "Field Notes: Life Systems",
    description: "Field Notes learning campaign creative.",
    ownerUserId: "u_emma",
    uploadedByUserId: "u_emma",
  },
  {
    id: "va_ad_ag1_1",
    kind: "ad" as const,
    title: "Greenline Daily Protocol",
    description: "Greenline routine campaign creative.",
    ownerUserId: "u_emma",
    uploadedByUserId: "u_emma",
  },
] satisfies VideoAssetSeedBase[];
