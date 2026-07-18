CREATE TABLE `ad_markers` (
	`id` text PRIMARY KEY NOT NULL,
	`episode_id` text NOT NULL,
	`kind` text NOT NULL,
	`time_ms` integer NOT NULL,
	`static_ad_id` text,
	`ab_ad_ids_json` text,
	`auto_pool_tag` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `ad_video_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`ad_id` text NOT NULL,
	`video_asset_id` text NOT NULL,
	`label` text,
	`is_primary` integer DEFAULT false NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `ad_video_assets_ad_asset_idx` ON `ad_video_assets` (`ad_id`,`video_asset_id`);--> statement-breakpoint
CREATE TABLE `ads` (
	`id` text PRIMARY KEY NOT NULL,
	`source_id` text NOT NULL,
	`podcast_id` text,
	`primary_video_asset_id` text,
	`title` text NOT NULL,
	`description` text,
	`brand` text NOT NULL,
	`campaign` text NOT NULL,
	`status` text NOT NULL,
	`owner_user_id` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `editor_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`episode_id` text NOT NULL,
	`user_id` text NOT NULL,
	`draft_state_json` text NOT NULL,
	`playhead_ms` integer NOT NULL,
	`zoom` integer NOT NULL,
	`timeline_scale` real NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `editor_sessions_episode_user_idx` ON `editor_sessions` (`episode_id`,`user_id`);--> statement-breakpoint
CREATE TABLE `export_jobs` (
	`id` text PRIMARY KEY NOT NULL,
	`episode_id` text NOT NULL,
	`snapshot_id` text NOT NULL,
	`view_id` text,
	`status` text NOT NULL,
	`progress_pct` integer DEFAULT 0 NOT NULL,
	`error` text,
	`log` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`started_at` text,
	`finished_at` text
);
--> statement-breakpoint
CREATE TABLE `podcast_episodes` (
	`id` text PRIMARY KEY NOT NULL,
	`podcast_id` text,
	`title` text NOT NULL,
	`description` text,
	`episode_number` integer,
	`published_at` text,
	`thumbnail_url` text,
	`duration_ms` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`owner_user_id` text NOT NULL,
	`main_video_asset_id` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `podcasts` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`description` text,
	`cover_image_url` text,
	`owner_user_id` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `podcasts_slug_unique` ON `podcasts` (`slug`);--> statement-breakpoint
CREATE TABLE `sources` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `timeline_snapshots` (
	`id` text PRIMARY KEY NOT NULL,
	`episode_id` text NOT NULL,
	`version` integer NOT NULL,
	`state_json` text NOT NULL,
	`created_by_user_id` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `timeline_snapshots_episode_version_idx` ON `timeline_snapshots` (`episode_id`,`version`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`role` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `video_assets` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`description` text,
	`source_url` text,
	`duration_ms` integer DEFAULT 0 NOT NULL,
	`owner_user_id` text NOT NULL,
	`uploaded_by_user_id` text NOT NULL,
	`provider` text NOT NULL,
	`provider_asset_id` text,
	`ingest_status` text NOT NULL,
	`playback_hls_url` text,
	`playback_dash_url` text,
	`download_url` text,
	`preview_url` text,
	`thumbnail_url` text,
	`metadata_json` text,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `video_clips` (
	`id` text PRIMARY KEY NOT NULL,
	`source_video_asset_id` text NOT NULL,
	`ad_id` text,
	`label` text,
	`start_ms` integer NOT NULL,
	`end_ms` integer NOT NULL,
	`provider_clip_asset_id` text,
	`created_by_user_id` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `video_views` (
	`id` text PRIMARY KEY NOT NULL,
	`episode_id` text NOT NULL,
	`snapshot_id` text NOT NULL,
	`output_video_asset_id` text,
	`status` text NOT NULL,
	`manifest_url` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `waveforms` (
	`video_asset_id` text PRIMARY KEY NOT NULL,
	`duration_ms` integer NOT NULL,
	`samples_json` text NOT NULL,
	`samples_per_second` integer NOT NULL,
	`updated_at` text NOT NULL
);
