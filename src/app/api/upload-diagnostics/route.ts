import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const payload = await request.json();
  console.error("[upload-diagnostics] direct-upload-failed", payload);
  return NextResponse.json({ ok: true });
}
