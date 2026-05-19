import Image from "next/image";
import Link from "next/link";
import type { EpisodeLibraryItem } from "@/types/domain";

const PUBLISHED_DATE_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const formatPublishedDate = (publishedAt: string | null) => {
  if (!publishedAt) return "Draft";

  const parsedDate = new Date(publishedAt);
  if (Number.isNaN(parsedDate.getTime())) {
    return "Draft";
  }

  return PUBLISHED_DATE_FORMATTER.format(parsedDate);
};

const formatDuration = (durationMs: number) => {
  const totalSeconds = Math.floor(durationMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  }

  return `${minutes}m`;
};

export function EpisodeLauncherCard({
  episode,
  markerCount,
}: {
  episode: EpisodeLibraryItem;
  markerCount: number;
}) {
  const heroImage =
    episode.mainVideoAsset?.thumbnailUrl ??
    episode.podcast?.coverImageUrl ??
    "/file.svg";

  return (
    <Link
      href={`/episodes/${episode.id}/ads`}
      className="group flex min-h-[var(--ads-launcher-card-h)] flex-col overflow-hidden rounded-[28px] border border-border bg-panel shadow-soft transition-transform duration-150 hover:-translate-y-0.5 hover:border-foreground/20"
    >
      <div className="relative h-[var(--ads-launcher-hero-h)] overflow-hidden border-b border-border bg-video-frame">
        <Image
          src={heroImage}
          alt={episode.title}
          fill
          sizes="(min-width: 1280px) 560px, 100vw"
          className="object-cover transition-transform duration-200 group-hover:scale-[1.01]"
          unoptimized
        />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/60 via-black/15 to-transparent" />
        <div className="absolute left-6 top-6 inline-flex rounded-full border border-white/25 bg-black/25 px-3 py-1 text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.16em] text-white/90 backdrop-blur-sm">
          Episode {episode.episodeNumber ?? "-"}
        </div>
        <div className="absolute bottom-6 left-6 right-6 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.16em] text-white/80">
              {episode.podcast?.name ?? "Podcast"}
            </p>
            <h2 className="mt-2 max-w-[34rem] text-[28px] font-bold leading-[1.15] tracking-tight text-white">
              {episode.title}
            </h2>
          </div>
          <span className="shrink-0 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
            Open editor
          </span>
        </div>
      </div>

      <div className="grid gap-5 p-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(240px,0.8fr)]">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span className="rounded-full border border-border bg-background px-3 py-1.5">
              {episode.status}
            </span>
            <span className="rounded-full border border-border bg-background px-3 py-1.5">
              {formatPublishedDate(episode.publishedAt)}
            </span>
          </div>
          <p className="max-w-[44rem] text-[length:var(--ads-body-size)] font-semibold leading-[calc(var(--ads-body-leading)+2px)] text-muted-foreground">
            Launch the full workspace for marker placement, timeline edits,
            waveform review, and in-editor ad library selection.
          </p>
        </div>

        <dl className="grid grid-cols-2 gap-3 text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)]">
          <div className="rounded-2xl border border-border bg-background px-4 py-3">
            <dt className="text-muted-foreground">Duration</dt>
            <dd className="mt-2 text-[length:var(--ads-body-size)] font-bold text-foreground">
              {formatDuration(episode.durationMs)}
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-background px-4 py-3">
            <dt className="text-muted-foreground">Markers</dt>
            <dd className="mt-2 text-[length:var(--ads-body-size)] font-bold text-foreground">
              {markerCount}
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-background px-4 py-3">
            <dt className="text-muted-foreground">Owner</dt>
            <dd className="mt-2 truncate text-[length:var(--ads-body-size)] font-bold text-foreground">
              {episode.owner.name}
            </dd>
          </div>
          <div className="rounded-2xl border border-border bg-background px-4 py-3">
            <dt className="text-muted-foreground">Playback</dt>
            <dd className="mt-2 text-[length:var(--ads-body-size)] font-bold text-foreground">
              {episode.mainVideoAsset?.ingestStatus ?? "unknown"}
            </dd>
          </div>
        </dl>
      </div>
    </Link>
  );
}
