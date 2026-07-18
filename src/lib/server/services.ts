import "server-only";
import { CloudflareStreamVideoProvider } from "@/lib/server/cloudflare-stream-video-provider";
import { D1DataStore } from "@/lib/server/d1-data-store";
import { CloudflareVideoEngine } from "@/lib/server/video-engine";
import { CloudflareWaveformService } from "@/lib/server/waveform-service";

export const dataStore = new D1DataStore();
export const videoProvider = new CloudflareStreamVideoProvider();
export const videoEngine = new CloudflareVideoEngine(dataStore, videoProvider);
export const waveformService = new CloudflareWaveformService(dataStore, videoProvider);
