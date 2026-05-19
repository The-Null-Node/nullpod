import { integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: text("role", { enum: ["admin", "editor"] }).notNull(),
  createdAt: text("created_at").notNull(),
});

export const sources = sqliteTable("sources", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: text("created_at").notNull(),
});

export const podcasts = sqliteTable("podcasts", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  coverImageUrl: text("cover_image_url"),
  ownerUserId: text("owner_user_id").notNull(),
  createdAt: text("created_at").notNull(),
});

export const videoAssets = sqliteTable("video_assets", {
  id: text("id").primaryKey(),
  kind: text("kind", {
    enum: ["podcast", "ad", "clip", "stitched_export"],
  }).notNull(),
  title: text("title").notNull(),
  description: text("description"),
  sourceUrl: text("source_url"),
  durationMs: integer("duration_ms").notNull().default(0),
  ownerUserId: text("owner_user_id").notNull(),
  uploadedByUserId: text("uploaded_by_user_id").notNull(),
  provider: text("provider", {
    enum: ["cloudflare_stream", "external_url"],
  }).notNull(),
  providerAssetId: text("provider_asset_id"),
  ingestStatus: text("ingest_status", {
    enum: ["draft", "uploading", "processing", "ready", "error"],
  }).notNull(),
  playbackHlsUrl: text("playback_hls_url"),
  playbackDashUrl: text("playback_dash_url"),
  downloadUrl: text("download_url"),
  previewUrl: text("preview_url"),
  thumbnailUrl: text("thumbnail_url"),
  metadataJson: text("metadata_json"),
  createdAt: text("created_at").notNull(),
});

export const ads = sqliteTable("ads", {
  id: text("id").primaryKey(),
  sourceId: text("source_id").notNull(),
  podcastId: text("podcast_id"),
  primaryVideoAssetId: text("primary_video_asset_id"),
  title: text("title").notNull(),
  description: text("description"),
  brand: text("brand").notNull(),
  campaign: text("campaign").notNull(),
  status: text("status", { enum: ["active", "paused"] }).notNull(),
  ownerUserId: text("owner_user_id").notNull(),
  createdAt: text("created_at").notNull(),
});

export const podcastEpisodes = sqliteTable("podcast_episodes", {
  id: text("id").primaryKey(),
  podcastId: text("podcast_id"),
  title: text("title").notNull(),
  description: text("description"),
  episodeNumber: integer("episode_number"),
  publishedAt: text("published_at"),
  thumbnailUrl: text("thumbnail_url"),
  durationMs: integer("duration_ms").notNull().default(0),
  status: text("status", { enum: ["draft", "published"] }).notNull().default("draft"),
  ownerUserId: text("owner_user_id").notNull(),
  mainVideoAssetId: text("main_video_asset_id").notNull(),
  createdAt: text("created_at").notNull(),
});

export const adVideoAssets = sqliteTable(
  "ad_video_assets",
  {
    id: text("id").primaryKey(),
    adId: text("ad_id").notNull(),
    videoAssetId: text("video_asset_id").notNull(),
    label: text("label"),
    isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: text("created_at").notNull(),
  },
  (table) => ({
    adAssetIdx: uniqueIndex("ad_video_assets_ad_asset_idx").on(
      table.adId,
      table.videoAssetId,
    ),
  }),
);

export const waveforms = sqliteTable("waveforms", {
  videoAssetId: text("video_asset_id").primaryKey(),
  durationMs: integer("duration_ms").notNull(),
  samplesJson: text("samples_json").notNull(),
  samplesPerSecond: integer("samples_per_second").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const adMarkers = sqliteTable("ad_markers", {
  id: text("id").primaryKey(),
  episodeId: text("episode_id").notNull(),
  kind: text("kind", { enum: ["auto", "static", "a_b"] }).notNull(),
  timeMs: integer("time_ms").notNull(),
  staticAdId: text("static_ad_id"),
  abAdIdsJson: text("ab_ad_ids_json"),
  autoPoolTag: text("auto_pool_tag"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const videoClips = sqliteTable("video_clips", {
  id: text("id").primaryKey(),
  sourceVideoAssetId: text("source_video_asset_id").notNull(),
  adId: text("ad_id"),
  label: text("label"),
  startMs: integer("start_ms").notNull(),
  endMs: integer("end_ms").notNull(),
  providerClipAssetId: text("provider_clip_asset_id"),
  createdByUserId: text("created_by_user_id").notNull(),
  createdAt: text("created_at").notNull(),
});

export const editorSessions = sqliteTable(
  "editor_sessions",
  {
    id: text("id").primaryKey(),
    episodeId: text("episode_id").notNull(),
    userId: text("user_id").notNull(),
    draftStateJson: text("draft_state_json").notNull(),
    playheadMs: integer("playhead_ms").notNull(),
    zoom: integer("zoom").notNull(),
    timelineScale: real("timeline_scale").notNull(),
    updatedAt: text("updated_at").notNull(),
  },
  (table) => ({
    episodeUserIdx: uniqueIndex("editor_sessions_episode_user_idx").on(
      table.episodeId,
      table.userId,
    ),
  }),
);

export const timelineSnapshots = sqliteTable(
  "timeline_snapshots",
  {
    id: text("id").primaryKey(),
    episodeId: text("episode_id").notNull(),
    version: integer("version").notNull(),
    stateJson: text("state_json").notNull(),
    createdByUserId: text("created_by_user_id").notNull(),
    createdAt: text("created_at").notNull(),
  },
  (table) => ({
    versionIdx: uniqueIndex("timeline_snapshots_episode_version_idx").on(
      table.episodeId,
      table.version,
    ),
  }),
);

export const videoViews = sqliteTable("video_views", {
  id: text("id").primaryKey(),
  episodeId: text("episode_id").notNull(),
  snapshotId: text("snapshot_id").notNull(),
  outputVideoAssetId: text("output_video_asset_id"),
  status: text("status", {
    enum: ["draft", "rendering", "ready", "failed"],
  }).notNull(),
  manifestUrl: text("manifest_url"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export const exportJobs = sqliteTable("export_jobs", {
  id: text("id").primaryKey(),
  episodeId: text("episode_id").notNull(),
  snapshotId: text("snapshot_id").notNull(),
  viewId: text("view_id"),
  status: text("status", {
    enum: ["queued", "running", "completed", "failed"],
  }).notNull(),
  progressPct: integer("progress_pct").notNull().default(0),
  error: text("error"),
  log: text("log"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
  startedAt: text("started_at"),
  finishedAt: text("finished_at"),
});
