import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { dataStore } from "@/lib/server/services";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await dataStore.getEpisodes());
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    podcastId?: string | null;
    title?: string;
    description?: string | null;
    episodeNumber?: number | null;
    publishedAt?: string | null;
    thumbnailUrl?: string | null;
    durationMs?: number;
    status?: "draft" | "published";
    ownerUserId?: string;
    mainVideoAssetId?: string;
  };

  const title = body.title?.trim();
  if (!title || !body.mainVideoAssetId) {
    return NextResponse.json(
      { message: "title and mainVideoAssetId are required" },
      { status: 400 },
    );
  }

  const currentUser = await dataStore.getCurrentUser();
  const episode = await dataStore.createEpisode({
    id: `ep_${randomUUID()}`,
    podcastId: body.podcastId ?? null,
    title,
    description: body.description ?? null,
    episodeNumber: body.episodeNumber ?? null,
    publishedAt: body.publishedAt ?? null,
    thumbnailUrl: body.thumbnailUrl ?? null,
    durationMs: body.durationMs ?? 0,
    status: body.status ?? "draft",
    ownerUserId: body.ownerUserId ?? currentUser.id,
    mainVideoAssetId: body.mainVideoAssetId,
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json(episode, { status: 201 });
}
