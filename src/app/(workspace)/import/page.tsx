"use client";

import Image from "next/image";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { AdsSectionCard } from "@/screens/ads/components/page/AdsSectionCard";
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
    <div className="mx-auto flex min-h-full w-full max-w-[var(--ads-page-max)] flex-col gap-[var(--ads-gap-y)] px-[var(--ads-page-px)] py-[var(--ads-page-py)]">
      <section className="flex flex-col gap-5 rounded-3xl border border-border bg-panel px-6 py-5 shadow-soft xl:flex-row xl:items-end xl:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Import
            </p>
            <div className="rounded-full border border-border bg-background px-4 py-2 text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
              {summary.total} asset{summary.total === 1 ? "" : "s"} in library
            </div>
          </div>
          <h1 className="mt-3 max-w-[42rem] text-[length:var(--ads-title-size)] font-bold leading-[var(--ads-title-leading)] tracking-tight text-foreground">
            Upload and organize media
          </h1>
          <p className="mt-3 max-w-[44rem] text-[length:var(--ads-body-size)] font-semibold leading-[calc(var(--ads-body-leading)+2px)] text-muted-foreground">
            Bring new video into the catalog, wait for stream readiness, and only then link it to an episode or ad.
          </p>
        </div>
        <div className="shrink-0">
          <UploadMediaModal />
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard label="Total assets" value={summary.total} />
        <SummaryCard label="Ready to use" value={summary.ready} />
        <SummaryCard label="Podcast masters" value={summary.podcast} />
        <SummaryCard label="Ad assets" value={summary.ad} />
      </section>

      <AdsSectionCard
        title="All media"
        description="Every imported asset, its ingest status, and the record it currently feeds."
      >
        {isLoading ? (
          <div className="text-[length:var(--ads-body-size)] font-semibold text-muted-foreground">
            Loading media library...
          </div>
        ) : error ? (
          <div className="text-[length:var(--ads-body-size)] font-semibold text-destructive">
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
          <div className="py-4 text-center text-[length:var(--ads-body-size)] font-semibold text-muted-foreground">
            No media has been imported yet.
          </div>
        )}
      </AdsSectionCard>
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-border bg-panel p-5 shadow-soft">
      <div className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </div>
      <div className="mt-3 text-[28px] font-bold leading-none tracking-tight text-foreground">
        {value}
      </div>
    </div>
  );
}
