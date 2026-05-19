import path from "node:path";

export const getDataDirectory = () =>
  process.env.VIDEOPOD_DATA_DIR ?? path.join(process.cwd(), "data");

export const getSeedMediaDirectory = () =>
  process.env.VIDEOPOD_SEED_MEDIA_DIR ?? path.join(getDataDirectory(), "seed-media");

export const getDatabaseFilePath = () =>
  process.env.VIDEOPOD_DATABASE_PATH ??
  path.join(getDataDirectory(), "videopod.sqlite");

export const getExportDirectory = () =>
  process.env.VIDEOPOD_EXPORT_DIR ?? path.join(getDataDirectory(), "exports");

export const getCloudflareStreamConfig = () => {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
  const apiToken = process.env.CLOUDFLARE_STREAM_API_TOKEN ?? "";

  return {
    accountId,
    apiToken,
    enabled: Boolean(accountId && apiToken),
  };
};
