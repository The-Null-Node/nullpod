CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE sources (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE video_assets (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  source_url TEXT,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  owner_user_id TEXT NOT NULL,
  uploaded_by_user_id TEXT NOT NULL,
  provider TEXT NOT NULL,
  provider_asset_id TEXT,
  ingest_status TEXT NOT NULL,
  playback_hls_url TEXT,
  playback_dash_url TEXT,
  download_url TEXT,
  preview_url TEXT,
  thumbnail_url TEXT,
  metadata_json TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id),
  FOREIGN KEY (uploaded_by_user_id) REFERENCES users(id)
);

CREATE TABLE ads (
  id TEXT PRIMARY KEY NOT NULL,
  source_id TEXT NOT NULL,
  primary_video_asset_id TEXT,
  title TEXT NOT NULL,
  description TEXT,
  brand TEXT NOT NULL,
  campaign TEXT NOT NULL,
  status TEXT NOT NULL,
  owner_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (source_id) REFERENCES sources(id),
  FOREIGN KEY (primary_video_asset_id) REFERENCES video_assets(id),
  FOREIGN KEY (owner_user_id) REFERENCES users(id)
);

CREATE TABLE podcast_episodes (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  published_at TEXT,
  owner_user_id TEXT NOT NULL,
  main_video_asset_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id),
  FOREIGN KEY (main_video_asset_id) REFERENCES video_assets(id)
);

CREATE TABLE waveforms (
  video_asset_id TEXT PRIMARY KEY NOT NULL,
  duration_ms INTEGER NOT NULL,
  samples_json TEXT NOT NULL,
  samples_per_second INTEGER NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (video_asset_id) REFERENCES video_assets(id)
);

CREATE TABLE ad_markers (
  id TEXT PRIMARY KEY NOT NULL,
  episode_id TEXT NOT NULL,
  kind TEXT NOT NULL,
  time_ms INTEGER NOT NULL,
  static_ad_id TEXT,
  ab_ad_ids_json TEXT,
  auto_pool_tag TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (episode_id) REFERENCES podcast_episodes(id),
  FOREIGN KEY (static_ad_id) REFERENCES ads(id)
);

CREATE TABLE video_clips (
  id TEXT PRIMARY KEY NOT NULL,
  source_video_asset_id TEXT NOT NULL,
  ad_id TEXT,
  label TEXT,
  start_ms INTEGER NOT NULL,
  end_ms INTEGER NOT NULL,
  provider_clip_asset_id TEXT,
  created_by_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (source_video_asset_id) REFERENCES video_assets(id),
  FOREIGN KEY (ad_id) REFERENCES ads(id),
  FOREIGN KEY (created_by_user_id) REFERENCES users(id)
);

CREATE TABLE editor_sessions (
  id TEXT PRIMARY KEY NOT NULL,
  episode_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  draft_state_json TEXT NOT NULL,
  playhead_ms INTEGER NOT NULL,
  zoom INTEGER NOT NULL,
  timeline_scale REAL NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (episode_id, user_id),
  FOREIGN KEY (episode_id) REFERENCES podcast_episodes(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE timeline_snapshots (
  id TEXT PRIMARY KEY NOT NULL,
  episode_id TEXT NOT NULL,
  version INTEGER NOT NULL,
  state_json TEXT NOT NULL,
  created_by_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (episode_id, version),
  FOREIGN KEY (episode_id) REFERENCES podcast_episodes(id),
  FOREIGN KEY (created_by_user_id) REFERENCES users(id)
);

CREATE TABLE video_views (
  id TEXT PRIMARY KEY NOT NULL,
  episode_id TEXT NOT NULL,
  snapshot_id TEXT NOT NULL,
  output_video_asset_id TEXT,
  status TEXT NOT NULL,
  manifest_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (episode_id) REFERENCES podcast_episodes(id),
  FOREIGN KEY (snapshot_id) REFERENCES timeline_snapshots(id),
  FOREIGN KEY (output_video_asset_id) REFERENCES video_assets(id)
);

CREATE TABLE export_jobs (
  id TEXT PRIMARY KEY NOT NULL,
  episode_id TEXT NOT NULL,
  snapshot_id TEXT NOT NULL,
  view_id TEXT,
  status TEXT NOT NULL,
  progress_pct INTEGER NOT NULL DEFAULT 0,
  error TEXT,
  log TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  started_at TEXT,
  finished_at TEXT,
  FOREIGN KEY (episode_id) REFERENCES podcast_episodes(id),
  FOREIGN KEY (snapshot_id) REFERENCES timeline_snapshots(id),
  FOREIGN KEY (view_id) REFERENCES video_views(id)
);
