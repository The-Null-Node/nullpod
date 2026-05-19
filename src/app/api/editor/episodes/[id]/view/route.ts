import { NextRequest, NextResponse } from "next/server";
import { dataStore, videoEngine } from "@/lib/server/services";

type Params = { params: Promise<{ id: string }> };

export const runtime = "nodejs";

export async function GET(request: NextRequest, { params }: Params) {
  const { id } = await params;
  const currentUser = await dataStore.getCurrentUser();
  const userId = request.nextUrl.searchParams.get("userId") ?? currentUser.id;

  try {
    const view = await videoEngine.getEditorView(id, userId);
    return NextResponse.json(view);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to load editor view";
    const status = message.includes("not found") ? 404 : 500;
    return NextResponse.json({ message }, { status });
  }
}
