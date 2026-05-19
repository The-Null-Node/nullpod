import { NextRequest, NextResponse } from "next/server";
import { dataStore } from "@/lib/server/services";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const body = (await request.json()) as {
    videoAssetId?: string;
    label?: string | null;
    isPrimary?: boolean;
    sortOrder?: number;
  };

  if (!body.videoAssetId) {
    return NextResponse.json({ message: "videoAssetId is required" }, { status: 400 });
  }

  const link = await dataStore.attachAssetToAd({
    adId: id,
    videoAssetId: body.videoAssetId,
    label: body.label ?? null,
    isPrimary: body.isPrimary ?? false,
    sortOrder: body.sortOrder ?? 0,
  });

  return NextResponse.json(link, { status: 201 });
}
