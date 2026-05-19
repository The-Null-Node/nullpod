import { NextResponse } from "next/server";
import { dataStore, waveformService } from "@/lib/server/services";

type Params = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(_: Request, { params }: Params) {
  const { id } = await params;
  const waveform = await dataStore.getWaveform(id);
  if (!waveform) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
  return NextResponse.json(waveform);
}

export async function POST(_: Request, { params }: Params) {
  const { id } = await params;
  console.log("[waveform-route] request", { assetId: id });
  const asset = await dataStore.getVideoAssetById(id);
  if (!asset) {
    console.error("[waveform-route] asset-not-found", { assetId: id });
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  try {
    const waveform = await waveformService.ensureWaveform(id);
    console.log("[waveform-route] success", {
      assetId: id,
      durationMs: waveform.durationMs,
      sampleCount: waveform.samples.length,
      samplesPerSecond: waveform.samplesPerSecond,
    });
    return NextResponse.json(waveform, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to generate waveform";
    const status = message.includes("still") ? 409 : 500;
    console.error("[waveform-route] failure", {
      assetId: id,
      status,
      message,
    });
    return NextResponse.json({ message }, { status });
  }
}
