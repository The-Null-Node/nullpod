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
    title: "Episode 503 master",
    description: "Seed main podcast source video for episode 503.",
    ownerUserId: "u_emma",
    uploadedByUserId: "u_denis",
  },
  {
    id: "va_ad_es_1",
    kind: "ad" as const,
    title: "Eight Sleep Pod 5 launch",
    description: "Primary Eight Sleep Pod 5 launch creative.",
    ownerUserId: "u_emma",
    uploadedByUserId: "u_denis",
  },
  {
    id: "va_ad_br_1",
    kind: "ad" as const,
    title: "Brilliant Biology",
    description: "Brilliant biology creative.",
    ownerUserId: "u_emma",
    uploadedByUserId: "u_emma",
  },
  {
    id: "va_ad_ag1_1",
    kind: "ad" as const,
    title: "AG1 Morning Routine",
    description: "AG1 routine-first creative.",
    ownerUserId: "u_emma",
    uploadedByUserId: "u_emma",
  },
] satisfies VideoAssetSeedBase[];
