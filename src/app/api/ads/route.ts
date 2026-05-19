import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { dataStore } from "@/lib/server/services";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await dataStore.getAds());
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    sourceId?: string;
    podcastId?: string | null;
    title?: string;
    description?: string | null;
    brand?: string;
    campaign?: string;
    ownerUserId?: string;
    status?: "active" | "paused";
  };

  const sourceId = body.sourceId?.trim();
  const title = body.title?.trim();
  const brand = body.brand?.trim();
  const campaign = body.campaign?.trim();
  if (!sourceId || !title || !brand || !campaign) {
    return NextResponse.json({ message: "Missing required fields" }, { status: 400 });
  }

  const currentUser = await dataStore.getCurrentUser();
  const ad = await dataStore.createAd({
    id: `ad_${randomUUID()}`,
    sourceId,
    podcastId: body.podcastId ?? null,
    primaryVideoAssetId: null,
    title,
    description: body.description ?? null,
    brand,
    campaign,
    ownerUserId: body.ownerUserId ?? currentUser.id,
    status: body.status ?? "active",
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json(ad, { status: 201 });
}
