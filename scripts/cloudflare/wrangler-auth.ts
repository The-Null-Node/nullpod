import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

type WranglerAuthToken =
  | { type: "api_token"; token: string }
  | { type: "oauth"; token: string }
  | { type: "api_key"; key: string; email: string };

export type WranglerBearerAuth = {
  token: string;
  type: "api_token" | "oauth";
  source: "cloudflare_api_token" | "cloudflare_stream_api_token" | "wrangler";
};

const LOCAL_ENV_FILES = [".env.local", ".env", ".dev.vars"];

const parseEnvLine = (line: string) => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;

  const separatorIndex = trimmed.indexOf("=");
  if (separatorIndex === -1) return null;

  const key = trimmed.slice(0, separatorIndex).trim();
  const rawValue = trimmed.slice(separatorIndex + 1).trim();
  const value = rawValue.replace(/^['"]|['"]$/g, "");
  return { key, value };
};

export const getLocalConfigValue = (name: string) => {
  const runtimeValue = process.env[name];
  if (runtimeValue) {
    return runtimeValue;
  }

  for (const fileName of LOCAL_ENV_FILES) {
    const filePath = path.resolve(process.cwd(), fileName);
    if (!fs.existsSync(filePath)) continue;

    const contents = fs.readFileSync(filePath, "utf8");
    for (const line of contents.split(/\r?\n/)) {
      const parsed = parseEnvLine(line);
      if (parsed?.key === name) {
        return parsed.value;
      }
    }
  }

  return undefined;
};

export const getWranglerBearerAuth = async (): Promise<WranglerBearerAuth> => {
  const apiToken = getLocalConfigValue("CLOUDFLARE_API_TOKEN");
  if (apiToken) {
    return {
      token: apiToken,
      type: "api_token",
      source: "cloudflare_api_token",
    };
  }

  const streamApiToken = getLocalConfigValue("CLOUDFLARE_STREAM_API_TOKEN");
  if (streamApiToken) {
    return {
      token: streamApiToken,
      type: "api_token",
      source: "cloudflare_stream_api_token",
    };
  }

  const { stdout } = await execFileAsync("npx", [
    "wrangler",
    "auth",
    "token",
    "--json",
  ]);
  const auth = JSON.parse(stdout) as WranglerAuthToken;

  if (auth.type === "api_key") {
    throw new Error(
      "wrangler auth token returned API key/email credentials. Use OAuth or an API token for Stream scripts.",
    );
  }

  return {
    ...auth,
    source: "wrangler",
  };
};
