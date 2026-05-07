import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { dataStore, videoProvider } from "@/lib/server/services";
import type { AssetKind } from "@/types/domain";

type Params = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const body = (await request.json()) as {
    label?: string | null;
    startMs: number;
    endMs: number;
    adId?: string | null;
    createdByUserId?: string;
    createProviderClip?: boolean;
    kind?: AssetKind;
  };

  const sourceAsset = await dataStore.getVideoAssetById(id);
  if (!sourceAsset) {
    return NextResponse.json({ message: "Source asset not found" }, { status: 404 });
  }

  const currentUser = await dataStore.getCurrentUser();
  let providerClipAssetId: string | null = null;
  let clipAsset = null;

  if (body.createProviderClip !== false && sourceAsset.providerAssetId) {
    const providerClip = await videoProvider.createClip({
      providerAssetId: sourceAsset.providerAssetId,
      title: body.label?.trim() || `${sourceAsset.title} clip`,
      startMs: body.startMs,
      endMs: body.endMs,
      creatorId: body.createdByUserId ?? currentUser.id,
      metadata: { sourceVideoAssetId: sourceAsset.id },
    });

    providerClipAssetId = providerClip.providerAssetId;
    clipAsset = await dataStore.createVideoAsset({
      id: `asset_${randomUUID()}`,
      kind: body.kind ?? "clip",
      title: providerClip.title,
      description: body.label ?? null,
      sourceUrl: null,
      durationMs: providerClip.durationMs,
      ownerUserId: sourceAsset.ownerUserId,
      uploadedByUserId: body.createdByUserId ?? currentUser.id,
      provider: videoProvider.kind,
      providerAssetId: providerClip.providerAssetId,
      ingestStatus: providerClip.ingestStatus,
      playbackHlsUrl: providerClip.playbackHlsUrl,
      playbackDashUrl: providerClip.playbackDashUrl,
      downloadUrl: providerClip.downloadUrl,
      previewUrl: providerClip.previewUrl,
      thumbnailUrl: providerClip.thumbnailUrl ?? sourceAsset.thumbnailUrl,
      metadata: providerClip.metadata,
      createdAt: new Date().toISOString(),
    });
  }

  const clip = await dataStore.createVideoClip({
    sourceVideoAssetId: sourceAsset.id,
    adId: body.adId ?? null,
    label: body.label ?? null,
    startMs: body.startMs,
    endMs: body.endMs,
    providerClipAssetId,
    createdByUserId: body.createdByUserId ?? currentUser.id,
  });

  return NextResponse.json({ clip, asset: clipAsset }, { status: 201 });
}
