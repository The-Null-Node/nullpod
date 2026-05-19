import {
  normalizeStreamVideo,
  resolveAccountId,
  streamRequest,
  type CloudflareStreamVideo,
} from "./stream-api";

const args = process.argv.slice(2);

const getFlag = (name: string) => {
  const index = args.indexOf(name);
  if (index === -1) return undefined;
  return args[index + 1];
};

async function main() {
  const accountId = resolveAccountId(getFlag("--account-id") ?? null, null);
  const limit = Number(getFlag("--limit") ?? "100");
  const search = getFlag("--search")?.toLowerCase() ?? null;
  const videoName = getFlag("--video-name")?.toLowerCase() ?? null;
  const creator = getFlag("--creator")?.toLowerCase() ?? null;
  const status = getFlag("--status")?.toLowerCase() ?? null;

  const videos = await streamRequest<CloudflareStreamVideo[]>(accountId, "/videos", {
    limit: Number.isFinite(limit) ? Math.max(1, Math.min(limit, 1000)) : 100,
  });

  const normalizedVideos = videos.map(normalizeStreamVideo).filter((video) => {
    if (search) {
      const haystack = `${video.name ?? ""} ${video.meta?.filename ?? ""}`.toLowerCase();
      if (!haystack.includes(search)) return false;
    }

    if (videoName && !(video.name ?? "").toLowerCase().includes(videoName)) {
      return false;
    }

    if (creator && !(video.creator ?? "").toLowerCase().includes(creator)) {
      return false;
    }

    if (status && (video.ingestStatus ?? "").toLowerCase() !== status) {
      return false;
    }

    return true;
  });

  console.log(JSON.stringify(normalizedVideos, null, 2));
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
