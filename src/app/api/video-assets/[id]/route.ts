import { NextRequest, NextResponse } from "next/server";
import { dataStore, videoProvider } from "@/lib/server/services";

type Params = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const asset = await dataStore.getVideoAssetById(id);
  if (!asset) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
  return NextResponse.json(asset);
}

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    action?: "sync";
    includeDownload?: boolean;
  };

  const asset = await dataStore.getVideoAssetById(id);
  if (!asset) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  if (!asset.providerAssetId) {
    return NextResponse.json(
      { message: "Asset is not provider-backed" },
      { status: 400 },
    );
  }

  const synced = await videoProvider.getAsset(asset.providerAssetId);
  const downloadUrl = body.includeDownload
    ? await videoProvider.ensureDownload(asset.providerAssetId)
    : asset.downloadUrl;

  const updated = await dataStore.updateVideoAsset({
    id: asset.id,
    durationMs: synced.durationMs,
    ingestStatus: synced.ingestStatus,
    playbackHlsUrl: synced.playbackHlsUrl,
    playbackDashUrl: synced.playbackDashUrl,
    previewUrl: synced.previewUrl,
    thumbnailUrl: synced.thumbnailUrl ?? asset.thumbnailUrl,
    downloadUrl,
    metadata: synced.metadata,
  });

  return NextResponse.json(updated);
}
