"use client";

import Image from "next/image";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { UploadMediaModal } from "@/screens/ads/components/media/UploadMediaModal";
import { api } from "@/lib/api";

const formatDuration = (durationMs: number) => {
  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

const formatCreatedAt = (createdAt: string) => {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) {
    return createdAt;
  }

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const getLinkedRecordLabel = (asset: Awaited<ReturnType<typeof api.getAssetLibrary>>[number]) => {
  if (asset.linkedEpisode) {
    return `Episode: ${asset.linkedEpisode.title}`;
  }

  if (asset.linkedAd) {
    return `Ad: ${asset.linkedAd.title}`;
  }

  if (asset.podcast) {
    return `Podcast: ${asset.podcast.name}`;
  }

  return "Unlinked";
};

export default function ImportPage() {
  const { data: assets, isLoading, error } = useQuery({
    queryKey: ["asset-library"],
    queryFn: api.getAssetLibrary,
  });

  const summary = useMemo(() => {
    const assetLibrary = assets ?? [];
    return {
      total: assetLibrary.length,
      ready: assetLibrary.filter((asset) => asset.ingestStatus === "ready").length,
      podcast: assetLibrary.filter((asset) => asset.kind === "podcast").length,
      ad: assetLibrary.filter((asset) => asset.kind === "ad").length,
    };
  }, [assets]);

  return (
    <div className="space-y-8 p-6 sm:p-8">
      <section className="flex flex-col gap-6 rounded-3xl border border-border bg-card p-6 shadow-sm lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-3">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-muted-foreground">
            Import
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">
            Upload and organize media
          </h1>
          <p className="max-w-3xl text-sm text-muted-foreground">
            Bring new video into the catalog, wait for stream readiness, and only then link it to an episode or ad.
          </p>
        </div>
        <UploadMediaModal />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total assets" value={summary.total} />
        <SummaryCard label="Ready to use" value={summary.ready} />
        <SummaryCard label="Podcast masters" value={summary.podcast} />
        <SummaryCard label="Ad assets" value={summary.ad} />
      </section>

      <section className="rounded-3xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold">All media</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Every imported asset, its ingest status, and the record it currently feeds.
          </p>
        </div>

        {isLoading ? (
          <div className="px-5 py-6 text-sm text-muted-foreground">
            Loading media library...
          </div>
        ) : error ? (
          <div className="px-5 py-6 text-sm text-destructive">
            {error instanceof Error ? error.message : "Unable to load media library."}
          </div>
        ) : assets && assets.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-left text-sm">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Media</th>
                  <th className="px-5 py-3 font-medium">Kind</th>
                  <th className="px-5 py-3 font-medium">Owner</th>
                  <th className="px-5 py-3 font-medium">Uploader</th>
                  <th className="px-5 py-3 font-medium">Linked record</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Duration</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((asset) => (
                  <tr key={asset.id} className="border-t border-border align-top">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-lg bg-muted">
                          <Image
                            src={asset.thumbnailUrl}
                            alt={asset.title}
                            fill
                            sizes="64px"
                            className="object-cover"
                            unoptimized
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-foreground">
                            {asset.title}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {asset.id}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 uppercase">{asset.kind}</td>
                    <td className="px-5 py-4">{asset.owner.name}</td>
                    <td className="px-5 py-4">{asset.uploadedBy.name}</td>
                    <td className="px-5 py-4">{getLinkedRecordLabel(asset)}</td>
                    <td className="px-5 py-4">
                      <span className="rounded-full border border-border bg-background px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.12em] text-foreground">
                        {asset.ingestStatus}
                      </span>
                    </td>
                    <td className="px-5 py-4">{formatDuration(asset.durationMs)}</td>
                    <td className="px-5 py-4">{formatCreatedAt(asset.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="px-5 py-10 text-center text-sm text-muted-foreground">
            No media has been imported yet.
          </div>
        )}
      </section>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="text-sm font-medium text-muted-foreground">{label}</div>
      <div className="mt-3 text-3xl font-bold tracking-tight text-foreground">
        {value}
      </div>
    </div>
  );
}
