import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { dataStore } from "@/lib/server/services";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await dataStore.getPodcasts());
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    name?: string;
    slug?: string;
    description?: string | null;
    coverImageUrl?: string | null;
    ownerUserId?: string;
  };

  const name = body.name?.trim();
  const slug = body.slug?.trim();
  if (!name || !slug) {
    return NextResponse.json({ message: "name and slug are required" }, { status: 400 });
  }

  const currentUser = await dataStore.getCurrentUser();
  const podcast = await dataStore.createPodcast({
    id: `pod_${randomUUID()}`,
    name,
    slug,
    description: body.description ?? null,
    coverImageUrl: body.coverImageUrl ?? null,
    ownerUserId: body.ownerUserId ?? currentUser.id,
    createdAt: new Date().toISOString(),
  });

  return NextResponse.json(podcast, { status: 201 });
}
