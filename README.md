# nullpod

Ad operations for video podcasts. Nullpod combines episode ingest, sponsor creative, dynamic marker placement, waveform navigation, composed playback, and timeline snapshots in one dark control surface.

## Stack

- Next.js 16 and React 19
- TypeScript and Tailwind CSS
- Drizzle ORM with local SQLite
- Cloudflare Stream for video ingest and playback
- TanStack Query and Zustand for editor state
- HLS.js for browser playback

## Local Development

Use Node.js 22 for compatibility with `better-sqlite3`.

```bash
npm install
npm run db:reset-seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The root route redirects to the episode launcher at `/ads`.

Optional local paths:

```bash
NULLPOD_DATA_DIR=./data
NULLPOD_DATABASE_PATH=./data/nullpod.sqlite
NULLPOD_SEED_MEDIA_DIR=./data/seed-media
NULLPOD_EXPORT_DIR=./data/exports
```

## Cloudflare Stream

Runtime uploads and Stream synchronization use:

```bash
CLOUDFLARE_ACCOUNT_ID=<your-account-id>
CLOUDFLARE_STREAM_API_TOKEN=<your-stream-token>
```

Useful commands:

```bash
npm run cf:whoami
npm run cf:stream:list -- --limit 20
npm run cf:stream:get -- --uid <stream-uid>
npm run cf:stream:seed -- --map scripts/cloudflare/stream-seed-map.json
```

`cf:stream:seed` writes provider metadata to `src/lib/server/db/generated-stream-video-assets.json`. Run `npm run db:reset-seed` afterward to rebuild the local catalog.

## Verification

```bash
npm run lint
npm run build
```

## Deployment Status

The current server runtime depends on `better-sqlite3`, local filesystem access, and `ffmpeg` child processes. Those pieces must move to deployable storage and media services before the full app can run on Cloudflare Workers.
