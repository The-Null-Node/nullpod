# Ads Timeline Plan

## Goal

Move the ads timeline from the current mock/static model to a real HLS-backed video timeline that uses precomputed waveform data fetched by `videoAssetId`.

## Batches

### Batch 1: Real waveform data contract

1. Add `WaveformData` to `src/types/domain.ts`
2. Add `api.getWaveform(assetId)` to `src/lib/api.ts`
3. Add mock waveform payloads to `src/lib/server/mock-db.ts`
4. Add `GET /api/video-assets/:id/waveform`

### Batch 2: Move waveform fetching out of the timeline

1. Fetch waveform in `src/screens/Index.tsx`
2. Keep fallback waveform generation in `Index.tsx`, not in timeline components
3. Pass `durationMs`, `waveformSamples`, and `waveformSamplesPerSecond` into `TimelinePanel`
4. Remove `useWaveformStore` coupling from `TimelinePanel`

### Batch 3: Fix timeline normalization

1. Delete stale `timelineTicks` constant
2. Lower `TIMELINE_BASE_PIXELS_PER_SECOND`
3. Add waveform bar density constants
4. Move marker widths to duration-driven sizing with kind-specific minimum widths

### Batch 4: Convert timeline geometry to px-based layout

1. Move marker positioning/widths to px geometry
2. Build pink spans from px gaps between markers
3. Keep playhead, ruler, and scrollbar aligned to the same real track width

### Batch 5: Rebuild waveform density

1. Stop stretching bars with `flex-1`
2. Render fixed-width bars with fixed gaps
3. Resample source samples to the available span width
4. Keep waveform bars capped to 50% of span height

### Batch 6: Ruler cleanup

1. Remove hard-coded fake ruler data
2. Generate ruler labels from real duration
3. If needed, promote ruler to a structured tick model matching Figma

## Product rules

1. Static marker width = linked ad duration
2. A/B marker width = max linked ad duration
3. Auto marker width = median active ad duration
4. Waveform API returns `samples + samplesPerSecond`
