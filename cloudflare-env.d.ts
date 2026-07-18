// Extend the global CloudflareEnv with nullpod-specific bindings.
// Run `npm run cf-typegen` to regenerate the base types from wrangler.jsonc.
declare global {
  interface CloudflareEnv {
    DB: D1Database;
    MEDIA: R2Bucket;
    MEDIA_TRANSFORM: Fetcher;
    ASSETS: Fetcher;
  }
}

export {};
