"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

const formatDuration = (durationMs: number) => {
  const totalSeconds = Math.floor(durationMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
};

export default function DashboardPage() {
  const { data: episodes, isLoading: episodesLoading } = useQuery({
    queryKey: ["episode-library"],
    queryFn: api.getEpisodeLibrary,
  });
  const { data: assets, isLoading: assetsLoading } = useQuery({
    queryKey: ["asset-library"],
    queryFn: api.getAssetLibrary,
  });

  return (
    <div className="space-y-8 p-6 sm:p-8">
      <section>
        <p className="text-sm font-medium text-muted-foreground">Dashboard</p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Episodes and assets</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Browse every seeded podcast episode, linked main asset, and owner relationship from one place.
        </p>
      </section>

      <section className="rounded-3xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold">Episodes</h2>
        </div>
        {episodesLoading ? (
          <div className="px-5 py-6 text-sm text-muted-foreground">Loading episodes...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Episode</th>
                  <th className="px-5 py-3 font-medium">Podcast</th>
                  <th className="px-5 py-3 font-medium">Owner</th>
                  <th className="px-5 py-3 font-medium">Duration</th>
                  <th className="px-5 py-3 font-medium">Markers</th>
                  <th className="px-5 py-3 font-medium">Published</th>
                  <th className="px-5 py-3 font-medium"></th>
                </tr>
              </thead>
              <tbody>
                {episodes?.map((episode) => (
                  <tr key={episode.id} className="border-t border-border align-top">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-foreground">{episode.title}</div>
                      <div className="text-xs text-muted-foreground">
                        {episode.status} • Episode {episode.episodeNumber ?? "-"}
                      </div>
                    </td>
                    <td className="px-5 py-4">{episode.podcast?.name ?? "Unassigned"}</td>
                    <td className="px-5 py-4">{episode.owner.name}</td>
                    <td className="px-5 py-4">{formatDuration(episode.durationMs)}</td>
                    <td className="px-5 py-4">{episode.markerCount}</td>
                    <td className="px-5 py-4">{episode.publishedAt ? episode.publishedAt.slice(0, 10) : "Draft"}</td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/episodes/${episode.id}/ads`}
                        className="font-semibold text-foreground underline underline-offset-4"
                      >
                        Open editor
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-border bg-card shadow-sm">
        <div className="border-b border-border px-5 py-4">
          <h2 className="text-lg font-semibold">Assets</h2>
        </div>
        {assetsLoading ? (
          <div className="px-5 py-6 text-sm text-muted-foreground">Loading assets...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-left text-sm">
              <thead className="bg-muted/40 text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Asset</th>
                  <th className="px-5 py-3 font-medium">Kind</th>
                  <th className="px-5 py-3 font-medium">Owner</th>
                  <th className="px-5 py-3 font-medium">Uploader</th>
                  <th className="px-5 py-3 font-medium">Linked record</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Duration</th>
                </tr>
              </thead>
              <tbody>
                {assets?.map((asset) => (
                  <tr key={asset.id} className="border-t border-border align-top">
                    <td className="px-5 py-4">
                      <div className="font-semibold text-foreground">{asset.title}</div>
                      <div className="text-xs text-muted-foreground">{asset.id}</div>
                    </td>
                    <td className="px-5 py-4 uppercase">{asset.kind}</td>
                    <td className="px-5 py-4">{asset.owner.name}</td>
                    <td className="px-5 py-4">{asset.uploadedBy.name}</td>
                    <td className="px-5 py-4">
                      {asset.linkedEpisode?.title ?? asset.linkedAd?.title ?? "Unlinked"}
                    </td>
                    <td className="px-5 py-4">{asset.ingestStatus}</td>
                    <td className="px-5 py-4">{formatDuration(asset.durationMs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
