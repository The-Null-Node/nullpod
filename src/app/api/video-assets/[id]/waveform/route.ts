import { NextResponse } from "next/server";
import { dataStore } from "@/lib/server/services";

type Params = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(_: Request, { params }: Params) {
  const { id } = await params;
  const waveform = await dataStore.getWaveform(id);
  if (!waveform) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
  return NextResponse.json(waveform);
}
