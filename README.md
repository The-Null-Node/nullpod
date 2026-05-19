This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Cloudflare / Wrangler

Wrangler is installed locally in this repo for Cloudflare account management and future deployment work.

Useful commands:

```bash
npm run cf:version
npm run cf:whoami
npm run cf:login
npm run cf:logout
npm run cf:auth:token
npm run cf:stream:list -- --limit 20
npm run cf:stream:get -- --uid <stream-uid>
npm run cf:stream:seed -- --map scripts/cloudflare/stream-seed-map.json --stdout
```

Current scope:

- Wrangler auth/account management is ready.
- Cloudflare Stream utility scripts use a small Worker probe with the `STREAM` binding, so they can query your Stream library with Wrangler auth alone.
- Cloudflare Stream API access in the app runtime still expects `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_STREAM_API_TOKEN` in your local environment.
- This app is not Worker-deployable yet because it still uses `better-sqlite3`, local filesystem access, and `ffmpeg` child processes.

Recommended local environment variables:

```bash
CLOUDFLARE_ACCOUNT_ID=<your-account-id>
CLOUDFLARE_STREAM_API_TOKEN=<your-stream-token>
```

The utility scripts read `CLOUDFLARE_ACCOUNT_ID` from your shell, `.env.local`, `.env`, or `.dev.vars`.

### Stream metadata scripts

The repo includes TypeScript scripts for discovering Stream metadata and turning uploaded Stream assets into seed-ready JSON.

1. Copy the example mapping file:

```bash
cp scripts/cloudflare/stream-seed-map.example.json scripts/cloudflare/stream-seed-map.json
```

2. Fill in the Stream UIDs for each seeded asset ID.

The repo now includes `scripts/cloudflare/stream-seed-map.json` for the four uploaded assets currently available.

3. Use the scripts:

```bash
npm run cf:stream:list -- --search "Episode"
npm run cf:stream:get -- --uid <stream-uid>
npm run cf:stream:seed -- --map scripts/cloudflare/stream-seed-map.json
```

`cf:stream:seed` now writes `src/lib/server/db/generated-stream-video-assets.json`, which `mock-catalog.ts` consumes automatically during seeding. The normal loop is:

```bash
# 1. Update scripts/cloudflare/stream-seed-map.json
# 2. Regenerate the provider metadata file
npm run cf:stream:seed -- --map scripts/cloudflare/stream-seed-map.json

# 3. Rebuild the local catalog
npm run db:reset-seed
```

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
