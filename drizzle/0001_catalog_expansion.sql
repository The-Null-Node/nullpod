CREATE TABLE podcasts (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  cover_image_url TEXT,
  owner_user_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  FOREIGN KEY (owner_user_id) REFERENCES users(id)
);

ALTER TABLE ads ADD COLUMN podcast_id TEXT;

ALTER TABLE podcast_episodes ADD COLUMN podcast_id TEXT;
ALTER TABLE podcast_episodes ADD COLUMN episode_number INTEGER;
ALTER TABLE podcast_episodes ADD COLUMN thumbnail_url TEXT;
ALTER TABLE podcast_episodes ADD COLUMN duration_ms INTEGER NOT NULL DEFAULT 0;
ALTER TABLE podcast_episodes ADD COLUMN status TEXT NOT NULL DEFAULT 'draft';

CREATE TABLE ad_video_assets (
  id TEXT PRIMARY KEY NOT NULL,
  ad_id TEXT NOT NULL,
  video_asset_id TEXT NOT NULL,
  label TEXT,
  is_primary INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  FOREIGN KEY (ad_id) REFERENCES ads(id),
  FOREIGN KEY (video_asset_id) REFERENCES video_assets(id)
);

CREATE UNIQUE INDEX ad_video_assets_ad_asset_idx
ON ad_video_assets(ad_id, video_asset_id);
