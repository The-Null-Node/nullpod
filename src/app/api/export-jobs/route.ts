import { NextRequest, NextResponse } from "next/server";
import { dataStore, videoEngine } from "@/lib/server/services";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const episodeId = request.nextUrl.searchParams.get("episodeId") ?? undefined;
  return NextResponse.json(await dataStore.listExportJobs(episodeId));
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    episodeId: string;
    snapshotId: string;
    runNow?: boolean;
  };

  const job = await videoEngine.createExportJob(body.episodeId, body.snapshotId);
  if (!body.runNow) {
    return NextResponse.json(job, { status: 201 });
  }

  const completed = await videoEngine.runExportJob(job.id);
  return NextResponse.json(completed, { status: 201 });
}
