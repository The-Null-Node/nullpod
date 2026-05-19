import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { dataStore, videoProvider } from "@/lib/server/services";
import type { AssetKind } from "@/types/domain";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await dataStore.getVideoAssets());
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as
    | {
        action: "direct-upload";
        kind: AssetKind;
        title: string;
        description?: string | null;
        ownerUserId?: string;
        uploadedByUserId?: string;
        maxDurationSeconds?: number;
        metadata?: Record<string, unknown>;
      }
    | {
        action: "import-url";
        kind: AssetKind;
        title: string;
        description?: string | null;
        ownerUserId?: string;
        uploadedByUserId?: string;
        sourceUrl: string;
        metadata?: Record<string, unknown>;
      };

  const currentUser = await dataStore.getCurrentUser();
  const ownerUserId = body.ownerUserId ?? currentUser.id;
  const uploadedByUserId = body.uploadedByUserId ?? currentUser.id;
  const title = body.title?.trim();

  if (!title) {
    return NextResponse.json({ message: "Title is required" }, { status: 400 });
  }

  if (body.action === "direct-upload") {
    const ticket = await videoProvider.createDirectUpload({
      title,
      creatorId: ownerUserId,
      maxDurationSeconds: body.maxDurationSeconds ?? 3600,
      metadata: body.metadata,
    });

    const asset = await dataStore.createVideoAsset({
      id: `asset_${randomUUID()}`,
      kind: body.kind,
      title,
      description: body.description ?? null,
      sourceUrl: null,
      durationMs: 0,
      ownerUserId,
      uploadedByUserId,
      provider: videoProvider.kind,
      providerAssetId: ticket.providerAssetId,
      ingestStatus: "uploading",
      playbackHlsUrl: null,
      playbackDashUrl: null,
      downloadUrl: null,
      previewUrl: null,
      thumbnailUrl: "/window.svg",
      metadata: body.metadata ?? null,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json(
      { asset, uploadUrl: ticket.uploadUrl },
      { status: 201 },
    );
  }

  const imported = await videoProvider.importFromUrl({
    title,
    sourceUrl: body.sourceUrl,
    creatorId: ownerUserId,
    metadata: body.metadata,
  });

  const asset = await dataStore.createVideoAsset({
    id: `asset_${randomUUID()}`,
    kind: body.kind,
    title,
    description: body.description ?? null,
    sourceUrl: body.sourceUrl,
    durationMs: imported.durationMs,
    ownerUserId,
    uploadedByUserId,
    provider: videoProvider.kind,
    providerAssetId: imported.providerAssetId,
    ingestStatus: imported.ingestStatus,
    playbackHlsUrl: imported.playbackHlsUrl,
    playbackDashUrl: imported.playbackDashUrl,
    downloadUrl: imported.downloadUrl,
    previewUrl: imported.previewUrl,
    thumbnailUrl: imported.thumbnailUrl ?? "/window.svg",
    metadata: imported.metadata,
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json(asset, { status: 201 });
}
