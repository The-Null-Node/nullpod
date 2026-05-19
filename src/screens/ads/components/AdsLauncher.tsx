"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { EpisodeLauncherCard } from "@/screens/ads/components/EpisodeLauncherCard";
import { api } from "@/lib/api";

export function AdsLauncher() {
  const { data: episodes, isLoading, error } = useQuery({
    queryKey: ["episode-library"],
    queryFn: api.getEpisodeLibrary,
  });

  const featuredEpisode = useMemo(() => episodes?.[0] ?? null, [episodes]);
  const remainingEpisodes = useMemo(() => episodes?.slice(1) ?? [], [episodes]);

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[var(--ads-page-max)] flex-col px-[var(--ads-page-px)] py-[var(--ads-page-py)]">
      <div className="mb-[var(--ads-gap-y)] flex items-center justify-between gap-4">
        <div>
          <p className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Episodes
          </p>
          <h1 className="mt-3 max-w-[42rem] text-[length:var(--ads-title-size)] font-bold leading-[var(--ads-title-leading)] tracking-tight text-foreground">
            Pick an episode to open the full ads editor workspace.
          </h1>
          <p className="mt-3 max-w-[44rem] text-[length:var(--ads-body-size)] font-semibold leading-[calc(var(--ads-body-leading)+2px)] text-muted-foreground">
            Start from the real seeded podcast line, then place markers, open the ad library modal, and work inside the timeline editor.
          </p>
        </div>
        <div className="hidden shrink-0 rounded-full border border-border bg-panel px-4 py-2 text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground xl:block">
          {episodes?.length ?? 0} episode{episodes?.length === 1 ? "" : "s"}
        </div>
      </div>

      {isLoading && (
        <div className="rounded-3xl border border-border bg-panel px-6 py-8 text-[length:var(--ads-body-size)] font-semibold text-muted-foreground shadow-soft">
          Loading episodes...
        </div>
      )}

      {error && (
        <div className="rounded-3xl border border-destructive/20 bg-destructive/5 px-6 py-8 text-[length:var(--ads-body-size)] font-semibold text-destructive shadow-soft">
          {error instanceof Error ? error.message : "Unable to load episodes."}
        </div>
      )}

      {!isLoading && !error && featuredEpisode && (
        <div className="space-y-6">
          <EpisodeLauncherCard
            episode={featuredEpisode}
            markerCount={featuredEpisode.markerCount}
          />

          {remainingEpisodes.length > 0 && (
            <section className="space-y-4">
              <h2 className="text-[length:var(--ads-body-size)] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                More episodes
              </h2>
              <div className="grid gap-4 xl:grid-cols-2">
                {remainingEpisodes.map((episode) => (
                  <EpisodeLauncherCard
                    key={episode.id}
                    episode={episode}
                    markerCount={episode.markerCount}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {!isLoading && !error && !featuredEpisode && (
        <div className="rounded-3xl border border-border bg-panel px-6 py-8 text-[length:var(--ads-body-size)] font-semibold text-muted-foreground shadow-soft">
          No episodes are available yet.
        </div>
      )}
    </div>
  );
}
