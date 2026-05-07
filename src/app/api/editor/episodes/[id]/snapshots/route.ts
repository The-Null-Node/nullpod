import { NextRequest, NextResponse } from "next/server";
import { dataStore, videoEngine } from "@/lib/server/services";
import type { TimelineSnapshotState } from "@/types/domain";

type Params = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const [latest, snapshots] = await Promise.all([
    dataStore.getLatestSnapshot(id),
    dataStore.listTimelineSnapshots(id),
  ]);
  return NextResponse.json({ latest, snapshots });
}

export async function POST(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const currentUser = await dataStore.getCurrentUser();
  const body = (await request.json().catch(() => ({}))) as {
    userId?: string;
    state?: TimelineSnapshotState;
  };

  const snapshot = body.state
    ? await dataStore.createTimelineSnapshot({
        episodeId: id,
        userId: body.userId ?? currentUser.id,
        state: body.state,
      })
    : await videoEngine.commitSnapshot(id, body.userId ?? currentUser.id);

  return NextResponse.json(snapshot, { status: 201 });
}
