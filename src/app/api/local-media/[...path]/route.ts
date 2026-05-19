import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getSeedMediaDirectory } from "@/lib/server/env";

const MIME_TYPES: Record<string, string> = {
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".mov": "video/quicktime",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".webp": "image/webp",
};

export const runtime = "nodejs";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: parts } = await params;
  const root = getSeedMediaDirectory();
  const filePath = path.resolve(root, ...parts);

  if (!filePath.startsWith(root)) {
    return NextResponse.json({ message: "Invalid path" }, { status: 400 });
  }

  try {
    const payload = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();

    return new Response(payload, {
      headers: {
        "Cache-Control": "no-store",
        "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
      },
    });
  } catch {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
}
