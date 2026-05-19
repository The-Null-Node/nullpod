import "server-only";
import { CloudflareStreamVideoProvider } from "@/lib/server/cloudflare-stream-video-provider";
import { SqliteDataStore } from "@/lib/server/sqlite-data-store";
import { LocalVideoEngine } from "@/lib/server/video-engine";
import { LocalWaveformService } from "@/lib/server/waveform-service";

export const dataStore = new SqliteDataStore();
export const videoProvider = new CloudflareStreamVideoProvider();
export const videoEngine = new LocalVideoEngine(dataStore, videoProvider);
export const waveformService = new LocalWaveformService(dataStore, videoProvider);
