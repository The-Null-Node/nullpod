import { NextRequest, NextResponse } from "next/server";
import { dataStore, videoEngine } from "@/lib/server/services";

type Params = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const job = await dataStore.getExportJobById(id);
  if (!job) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
  return NextResponse.json(job);
}

export async function POST(_: NextRequest, { params }: Params) {
  const { id } = await params;
  const job = await dataStore.getExportJobById(id);
  if (!job) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  const completed = await videoEngine.runExportJob(id);
  return NextResponse.json(completed);
}
