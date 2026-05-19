"use client";

import Image from "next/image";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

export default function ChannelsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["podcast-library"],
    queryFn: api.getPodcastLibrary,
  });

  return (
    <div className="space-y-8 p-6 sm:p-8">
      <section>
        <p className="text-sm font-medium text-muted-foreground">Channels</p>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">Podcasts and owners</h1>
      </section>

      {isLoading ? (
        <div className="text-sm text-muted-foreground">Loading podcasts...</div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
          {data?.map((item) => (
            <article
              key={item.podcast.id}
              className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm"
            >
              <div className="relative aspect-[16/9] bg-muted">
                {item.podcast.coverImageUrl ? (
                  <Image
                    src={item.podcast.coverImageUrl}
                    alt={item.podcast.name}
                    fill
                    sizes="(min-width: 1280px) 30vw, (min-width: 1024px) 45vw, 100vw"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="space-y-3 p-5">
                <div>
                  <h2 className="text-lg font-semibold tracking-tight">{item.podcast.name}</h2>
                  <p className="text-sm text-muted-foreground">Owner: {item.owner.name}</p>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-muted-foreground">Episodes</dt>
                    <dd className="font-medium text-foreground">{item.episodeCount}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Ads</dt>
                    <dd className="font-medium text-foreground">{item.adCount}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-muted-foreground">Latest episode</dt>
                    <dd className="font-medium text-foreground">
                      {item.latestEpisode?.title ?? "No episodes yet"}
                    </dd>
                  </div>
                </dl>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
