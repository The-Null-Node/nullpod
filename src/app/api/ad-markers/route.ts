import { NextRequest, NextResponse } from "next/server";
import { dataStore } from "@/lib/server/services";
import { AdMarker, MarkerKind } from "@/types/domain";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const episodeId = request.nextUrl.searchParams.get("episodeId") ?? undefined;
  return NextResponse.json(await dataStore.getAdMarkers(episodeId));
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    episodeId: string;
    kind: MarkerKind;
    timeMs: number;
    staticAdId?: string;
    abAdIds?: string[];
    autoPoolTag?: string;
  };

  const marker = await dataStore.createAdMarker(body);
  return NextResponse.json(marker, { status: 201 });
}

export async function PUT(request: NextRequest) {
  const body = (await request.json()) as {
    episodeId: string;
    markers: AdMarker[];
  };

  const markers = await dataStore.replaceAdMarkers(body.episodeId, body.markers);
  return NextResponse.json(markers);
}

export async function PATCH(request: NextRequest) {
  const body = (await request.json()) as {
    updates: Array<{ id: string; timeMs: number }>;
  };

  const updated = await dataStore.updateAdMarkers(body.updates);
  return NextResponse.json(updated);
}
