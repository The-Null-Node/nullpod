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
  const uid = getFlag("--uid") ?? args.find((arg) => !arg.startsWith("--"));
  if (!uid) {
    throw new Error("Usage: npm run cf:stream:get -- --uid <stream-uid>");
  }

  const accountId = resolveAccountId(getFlag("--account-id") ?? null, null);
  const video = await streamRequest<CloudflareStreamVideo>(accountId, `/videos/${uid}`);

  console.log(JSON.stringify(normalizeStreamVideo(video), null, 2));
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
