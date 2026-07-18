import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";

const MIME_TYPES: Record<string, string> = {
  ".gif": "image/gif",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".mov": "video/quicktime",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".webp": "image/webp",
};

export const runtime = "edge";

export async function GET(
  _: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path: parts } = await params;
  const key = parts.map(decodeURIComponent).join("/");

  try {
    const { env } = getCloudflareContext();
    const object = await env.MEDIA.get(key);

    if (!object) {
      return NextResponse.json({ message: "Not found" }, { status: 404 });
    }

    const ext = "." + (key.split(".").pop() ?? "");
    return new Response(object.body, {
      headers: {
        "Cache-Control": "public, max-age=3600",
        "Content-Type": MIME_TYPES[ext.toLowerCase()] ?? "application/octet-stream",
      },
    });
  } catch {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }
}
