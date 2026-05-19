import fs from "node:fs/promises";
import path from "node:path";
import {
  createStreamBindingClient,
  loadSeedMap,
  normalizeStreamVideo,
  resolveAccountId,
  type CloudflareStreamVideo,
} from "./stream-api";
import { videoAssetSeedBase } from "../../src/lib/server/db/video-asset-seed-base";

const args = process.argv.slice(2);

const getFlag = (name: string) => {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  return args[index + 1];
};

async function main() {
  const mapFile = getFlag("--map") ?? "scripts/cloudflare/stream-seed-map.json";
  const outputFile =
    getFlag("--out") ?? "src/lib/server/db/generated-stream-video-assets.json";
  const shouldPrintJson = args.includes("--stdout");
  const { payload } = await loadSeedMap(mapFile);
  const accountId = resolveAccountId(
    getFlag("--account-id") ?? null,
    payload.accountId ?? null,
  );

  const assetIds = Object.keys(payload.assets);
  if (!assetIds.length) {
    throw new Error(`No assets found in ${mapFile}`);
  }

  const assetsById = new Map(videoAssetSeedBase.map((asset) => [asset.id, asset]));
  const missingAssetIds = assetIds.filter((assetId) => !assetsById.has(assetId));
  if (missingAssetIds.length) {
    throw new Error(
      `Seed asset IDs not found in mockCatalog.videoAssets: ${missingAssetIds.join(", ")}`,
    );
  }

  const client = await createStreamBindingClient(accountId);

  try {
    const seedAssets = await Promise.all(
      assetIds.map(async (assetId) => {
        const baseAsset = assetsById.get(assetId);
        if (!baseAsset) {
          throw new Error(`Mock asset ${assetId} not found`);
        }

        const uid = payload.assets[assetId];
        const streamVideo = await client.request<CloudflareStreamVideo>(`/videos/${uid}`);
        const normalized = normalizeStreamVideo(streamVideo);

        if (!normalized.playbackHlsUrl) {
        console.error(
          `Warning: ${assetId} (${uid}) does not have an HLS playback URL yet. Current status: ${normalized.ingestStatus ?? "unknown"}`,
        );
      }

      return {
        id: baseAsset.id,
        durationMs: normalized.durationMs,
        storage: "cloudflare_stream",
        providerAssetId: normalized.uid,
        playbackHlsUrl: normalized.playbackHlsUrl,
        playbackDashUrl: normalized.playbackDashUrl,
        thumbnailUrl: normalized.thumbnailUrl,
        previewUrl: normalized.previewUrl,
      };
      }),
    );

    const resolvedOutputFile = path.resolve(process.cwd(), outputFile);
    await fs.mkdir(path.dirname(resolvedOutputFile), { recursive: true });
    await fs.writeFile(`${resolvedOutputFile}.tmp`, `${JSON.stringify(seedAssets, null, 2)}\n`, "utf8");
    await fs.rename(`${resolvedOutputFile}.tmp`, resolvedOutputFile);

    console.log(`Wrote ${seedAssets.length} generated Stream asset records to ${resolvedOutputFile}`);
    if (shouldPrintJson) {
      console.log(JSON.stringify(seedAssets, null, 2));
    }
  } finally {
    await client.close();
  }
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
