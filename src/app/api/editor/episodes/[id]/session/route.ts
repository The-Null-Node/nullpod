import { NextRequest, NextResponse } from "next/server";
import { dataStore } from "@/lib/server/services";
import type { TimelineSnapshotState } from "@/types/domain";

type Params = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const currentUser = await dataStore.getCurrentUser();
  const userId = request.nextUrl.searchParams.get("userId") ?? currentUser.id;
  const session = await dataStore.getEditorSession(id, userId);
  return NextResponse.json(session);
}

export async function PUT(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const currentUser = await dataStore.getCurrentUser();
  const body = (await request.json()) as {
    userId?: string;
    playheadMs: number;
    zoom: number;
    timelineScale: number;
    draftState: TimelineSnapshotState;
  };

  const session = await dataStore.saveEditorSession({
    episodeId: id,
    userId: body.userId ?? currentUser.id,
    playheadMs: body.playheadMs,
    zoom: body.zoom,
    timelineScale: body.timelineScale,
    draftState: body.draftState,
  });

  return NextResponse.json(session);
}
