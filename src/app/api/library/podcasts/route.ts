import { NextResponse } from "next/server";
import { dataStore } from "@/lib/server/services";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json(await dataStore.getPodcastLibrary());
}
