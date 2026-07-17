import path from "node:path";

export const getDataDirectory = () =>
  process.env.NULLPOD_DATA_DIR ?? path.join(process.cwd(), "data");

export const getSeedMediaDirectory = () =>
  process.env.NULLPOD_SEED_MEDIA_DIR ?? path.join(getDataDirectory(), "seed-media");

export const getDatabaseFilePath = () =>
  process.env.NULLPOD_DATABASE_PATH ??
  path.join(getDataDirectory(), "nullpod.sqlite");

export const getExportDirectory = () =>
  process.env.NULLPOD_EXPORT_DIR ?? path.join(getDataDirectory(), "exports");

export const getCloudflareStreamConfig = () => {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID ?? "";
  const apiToken = process.env.CLOUDFLARE_STREAM_API_TOKEN ?? "";

  return {
    accountId,
    apiToken,
    enabled: Boolean(accountId && apiToken),
  };
};
