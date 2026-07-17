# Ads Editor Recovery Plan

## Purpose

This file is the working source of truth for recovering the current `nullpod` ads editor and related import/media flows.

Use this plan as the reference before each implementation batch.

## Scope

Recover the current regressions in:

- timeline marker dragging, snapping, and drop placement
- playback-plan sync during optimistic marker moves
- timeline marker grip and playhead fidelity
- sidebar structure, spacing, and icon fidelity
- ad library overlays and A/B behavior
- waveform generation source selection
- player behavior and HLS quality switching
- import/upload flow and modal-first media page

## Ground Rules

- The exact current source tree is the only authority.
- Do not rely on old branches, remembered worktrees, or speculative recovery states.
- Recover behavior in small, ordered diffs.
- Do not mix structural drag fixes with unrelated UI polish in the same diff.
- Keep preview geometry, drop geometry, and playback-plan updates in the same coordinate system.
- Update this file after each completed diff so it remains current.

## Confirmed Regressions

### Timeline

- Small pointer drags can fling markers too far because drag distance is being amplified by viewport autoscroll.
- The local drag preview and final committed position do not resolve from the same anchor state.
- Left-to-right snapping triggers too early when dragging across another marker.
- Playback-plan updates can disagree with preview placement and cause flicker or marker jumps after drop.

### Timeline Fidelity

- Marker grips are still the generic dotted grips, not the final Figma treatment.
- The playhead handle is not yet restored to the final exact grip treatment.

### Sidebar

- `AdsSidebar.tsx` is still the old monolithic sidebar.
- Lucide nav icons are still in use instead of the custom Figma-matched icons.
- Weekly Plays and Live preview are still not wired in the recovered structure.

### Overlay / Library Flow

- `Overlays.tsx` still uses fake folder/search/sort behavior.
- A/B results still use `libraryAds.slice(0, 2)` instead of selection order.
- Create vs update marker copy is not restored.

### Upload / Media

- `/import` is still the old full-page admin-style upload form.
- The modal-first upload flow exists in `UploadMediaModal.tsx` but is not the active page flow.
- `api.logUploadDiagnostics` is referenced by the modal but does not exist in `src/lib/api.ts`.

### Waveform / Player

- `waveform-service.ts` still prefers download-first analysis and still forces download generation.
- `PlayerPanel.tsx` is still the older stripped-down player without the restored buffering and quality-switch handling.

## Diff Roadmap

### Diff 1: Unify Marker Drag Preview And Drop Geometry

Status: completed

Goal:

- Make the dragged marker body track the pointer predictably.
- Make the visible preview slot and final committed drop derive from the same resolved state.

Files:

- `src/screens/ads/components/timeline/TimelineMarkerFrame.tsx`
- `src/screens/ads/components/timeline/TimelineTrack.tsx`
- `src/screens/ads/components/TimelinePanel.tsx`
- `src/screens/ads/types.ts`

Work:

- Split free drag position from resolved snap position.
- Stop using `anchorTrail[0]` for slot preview while commit uses `anchorTrail.at(-1)`.
- Introduce one preview payload that carries the exact resolved anchor or resolved preview start used by both layout preview and drop commit.
- Keep the dragged marker body visually local while the slot preview reflects the resolved insertion point.
- Remove any first-anchor vs last-anchor mismatch from preview rendering.

Exit criteria:

- A marker dropped after a drag lands exactly where the preview indicated.
- No visible mismatch between the in-flight drag slot and the final committed slot.

Completed work:

- `TimelineMarkerPreview` now carries both raw drag position and resolved drop position.
- `TimelineMarkerFrame` now commits the same preview object used during drag.
- `TimelineTrack` now previews the resolved drop start instead of using the first anchor in the trail.
- `TimelinePanel` now resolves drop placement from the committed preview object instead of recomputing from a different anchor source.

### Diff 2: Remove Drag Amplification From Autoscroll

Status: completed

Goal:

- Stop the marker from racing across the timeline when the viewport autoscrolls.

Files:

- `src/screens/ads/components/timeline/TimelineMarkerFrame.tsx`
- `src/screens/ads/components/TimelinePanel.tsx`
- `src/screens/ads/components/timeline/TimelineTrack.tsx`

Work:

- Decouple marker drag delta from viewport autoscroll delta.
- Stop feeding viewport scroll movement back into the marker's effective drag distance in a way that amplifies pointer motion.
- Drive autoscroll from pointer proximity or explicit drag-center intent without multiplying the marker delta.
- Keep the marker body following pointer intent while the viewport moves independently.

Exit criteria:

- Small mouse drags produce proportionally small marker movement.
- Autoscroll can happen during drag without flinging the marker ahead of the cursor.

Completed work:

- Drag preview state now carries the pointer position in viewport space.
- Timeline drag autoscroll now keys off viewport-edge proximity from the pointer instead of marker-center content drift.
- Playhead autoscroll remains on the existing content-space path, so drag and playhead modes no longer share the same feedback loop.

### Diff 3: Tighten Snap Activation And Direction Rules

Status: completed

Goal:

- Prevent premature snapping when dragging across neighboring markers.

Files:

- `src/screens/ads/components/TimelinePanel.tsx`
- `src/screens/ads/components/timeline/TimelineMarkerFrame.tsx`
- `src/screens/ads/constants.ts`

Work:

- Refine `findPreviewAnchor()` so candidates only activate after the dragged marker meaningfully crosses the intended boundary.
- Add direction-aware snap hysteresis so left-to-right drags do not reserve a future slot too early.
- Clear stale anchors when the pointer reverses or exits the active snap region.
- Keep snap logic consistent between preview and commit.

Exit criteria:

- Dragging left-to-right over another marker does not snap early and stay there incorrectly.
- Snap only engages when the dragged marker has actually crossed the intended trigger boundary.

Completed work:

- Snap anchor lookup is now direction-aware.
- Rightward drags only reserve `after` slots once the dragged marker has crossed the neighbor center past the snap threshold.
- Leftward drags only reserve `before` slots once the dragged marker has crossed the neighbor center past the snap threshold.

### Diff 4: Fix Optimistic Drop Commit And Playback-Plan Sync

Status: completed

Goal:

- Eliminate post-drop flicker, playback-plan mismatches, and marker re-projection jumps.

Files:

- `src/screens/Index.tsx`
- `src/lib/playback-plan.ts`
- `src/screens/ads/components/TimelinePanel.tsx`

Work:

- Resolve the dropped marker ordering in composition space first.
- Batch-convert the resolved composition starts into source `timeMs` in a way that matches the committed ordering.
- Keep optimistic cache updates and playback-plan rebuilds aligned with the same resolved drop result.
- Preserve local draft positions until the editor view catches up with the same committed result.
- Remove the preview/commit/playback-plan disagreement that currently causes visible jumps.

Exit criteria:

- After drop, the marker stays where it was placed.
- The playback plan updates without flicker or jump-back behavior.
- The active playback segment mapping stays stable through marker moves.

Completed work:

- Drag preview playback lookup now uses the resolved snapped start instead of the raw free-drag start.
- Marker-drop commits now convert resolved composition starts to source `timeMs` through a stable lookup plan with the updated markers removed.
- Optimistic editor-view updates now rebuild the playback plan from the same resolved ordering that drove the drop commit.
- The rendered timeline now stays pinned to the committed playback plan during drag preview instead of reprojecting the active marker base position every frame.
- Timeline marker layout is now frozen from a snapshot at interaction start so incoming prop rebases cannot move the dragged marker base during the same pointer interaction.
- `draftPositions` now persist until live rendered marker positions actually match the drafted positions, instead of clearing on any `renderedMarkers` change.
- The dragged marker body is now rendered as a viewport-fixed overlay derived from the same canonical drag preview object that drives the slot preview, autoscroll target, and commit path.

### Diff 5: Restore Timeline Grip And Playhead Fidelity

Status: completed

Goal:

- Restore the final visual treatment for the playhead and marker grips.

Files:

- `src/screens/ads/components/timeline/TimelineVectorIcons.tsx`
- `src/screens/ads/components/timeline/TimelinePlayhead.tsx`
- `src/screens/ads/components/timeline/TimelineAutoMarker.tsx`
- `src/screens/ads/components/timeline/TimelineStaticMarker.tsx`
- `src/screens/ads/components/timeline/TimelineABMarker.tsx`

Work:

- Replace the current generic dotted grips with the final dark outer circle plus filled accent center treatment for markers.
- Restore the exact red playhead grip treatment.
- Keep all marker variants visually distinct while matching the same final grip language.

Exit criteria:

- Marker grips no longer use the generic dot-grid look.
- The playhead handle and grip match the intended final treatment.

Completed work:

- Replaced the generic dotted marker grips with dark outer dots and accent-colored centers.
- Updated the playhead grip to the recovered dot treatment and aligned the handle/line to the explicit `#EF4444` red.
- Kept the marker body components split so the dragged overlay and in-track markers share the same grip rendering.

### Diff 6: Restore Sidebar Structure, Spacing, And Custom Icons

Status: completed

Goal:

- Rebuild the sidebar around the recovered section structure and the Figma-matched icons.

Files:

- `src/screens/ads/components/AdsSidebar.tsx`
- `src/screens/ads/components/sidebar-icons.tsx`
- `src/screens/ads/components/sidebar/WeeklyPlaysSection.tsx`
- `src/screens/ads/components/sidebar/SidebarUtilitySection.tsx`
- `src/screens/ads/constants.ts`

Work:

- Replace the monolithic sidebar layout with the recovered three-part structure.
- Rewire the custom sidebar icons instead of Lucide icons.
- Add the missing sidebar sizing tokens used by the extracted sections.
- Keep Weekly Plays separate from the lower utility group.
- Keep Live preview in the lower utility section using the real `Switch`.

Exit criteria:

- Sidebar layout matches the recovered grouping.
- Nav icons are the custom SVG icons.
- Weekly Plays and Live preview are in their intended sections.

Completed work:

- Rebuilt `AdsSidebar` around the launcher/podcast switcher, custom-icon nav, and extracted lower sections.
- Replaced Lucide nav icons with the recovered custom sidebar icon set.
- Wired in `WeeklyPlaysSection` and `SidebarUtilitySection` as separate groups.
- Added the missing sidebar sizing and switch tokens in `constants.ts`.
- Added a custom feedback icon so the lower utility section no longer mixes in a Lucide glyph.

### Diff 7: Restore Ad Library Overlay Behavior

Status: completed

Goal:

- Replace the placeholder library modal behavior with the recovered interaction model.

Files:

- `src/screens/ads/components/Overlays.tsx`
- `src/stores/use-ui-store.ts`

Work:

- Add real local search/filter state to the folder panel and ad list.
- Add collapsible folder behavior.
- Add real sort selection state.
- Restore create vs update copy based on marker flow context.
- Use `selectedAbAdIds` order for A/B ranking and result presentation.
- Remove `libraryAds.slice(0, 2)` result generation.

Exit criteria:

- A/B result ordering matches selection order.
- Search, folders, and sort are real local interactions, not placeholders.
- Create/update wording matches the user action.

Completed work:

- Replaced the placeholder library overlay behavior with real local folder search, ad search, folder filtering, collapsible brand groups, and sort state.
- Switched create-vs-update overlay copy based on `editingMarkerId` so marker modals reflect whether the user is creating or updating.
- Changed A/B row selection to surface ranking order directly in the picker and results modal using `selectedAbAdIds` order instead of `libraryAds.slice(0, 2)`.

### Diff 8: Restore Waveform Analysis To Prefer HLS Playback

Status: completed

Goal:

- Stop waveform generation from depending on the broken download-first path.

Files:

- `src/lib/server/waveform-service.ts`
- `src/app/api/video-assets/[id]/waveform/route.ts`
- `src/app/api/video-assets/[id]/route.ts`

Work:

- Change waveform source preference to use `playbackHlsUrl` first, then other valid streamable sources.
- Remove the unconditional `ensureDownload()` call from waveform analysis.
- Keep download generation opt-in only.
- Preserve logging so provider-backed analysis failures remain diagnosable.

Exit criteria:

- Waveform generation works against ready Stream HLS assets.
- The `downloads/default.mp4` path is no longer required for normal waveform generation.

Completed work:

- Reordered waveform source selection to prefer `playbackHlsUrl`, then `streamUrl`, before falling back to source/download URLs.
- Removed the forced `ensureDownload()` path from provider-backed waveform analysis.
- Kept the sync/update path intact while preserving existing diagnostics.

### Diff 9: Restore Player Behavior And HLS Quality Handling

Status: completed

Goal:

- Bring back the recovered player behavior so playback does not race or flicker during source and quality changes.

Files:

- `src/screens/ads/components/PlayerPanel.tsx`

Work:

- Add explicit loading and buffering state.
- Restore safe pause/load/resume handling around source switches.
- Detect HLS levels and expose the quality menu.
- Use highlighted selected rows for quality selection instead of radio-dot UI.
- Restore hold-to-seek behavior for jump controls.
- Eliminate the current `play()` interruption races during source changes where possible.

Exit criteria:

- Source changes do not create obvious playback flicker.
- Quality switching preserves stable playback behavior.
- The player UI matches the recovered control behavior.

Completed work:

- Rebuilt `PlayerPanel` with explicit loading and buffering state overlays.
- Added HLS manifest level discovery and a highlighted selected-row quality menu.
- Added safer source mount and playback-intent sync handling around HLS/direct playback.
- Added hold-to-seek behavior on the inner chevron skip controls.

### Diff 10: Activate The Recovered Upload Flow On `/import`

Status: completed

Goal:

- Replace the old upload page with the recovered modal-first media flow.

Files:

- `src/app/(workspace)/import/page.tsx`
- `src/screens/ads/components/media/UploadMediaModal.tsx`
- `src/lib/api.ts`

Work:

- Add the missing `api.logUploadDiagnostics()` helper.
- Reuse the existing recovered upload modal flow instead of re-implementing it.
- Make `/import` a media page with CTA plus all-media list instead of the old inline upload form.
- Preserve multipart `FormData`, 200 MB guard, ingest polling, and ready-before-link behavior.

Exit criteria:

- `/import` no longer uses the old raw file POST form.
- Uploads only create downstream links after the asset is actually ready.

Completed work:

- Added the missing `api.logUploadDiagnostics()` helper used by the recovered upload modal.
- Replaced the old inline `/import` form with a media-library page that uses the modal-first `UploadMediaModal` flow.
- Added the all-media catalog view so imported assets, ingest state, and linked records are visible from the page.

### Diff 11: Final Playback And Timeline Verification Pass

Status: completed

Goal:

- Recheck the integrated editor after all preceding diffs so no hidden timing regressions remain.

Files:

- `src/screens/Index.tsx`
- `src/screens/ads/components/TimelinePanel.tsx`
- `src/screens/ads/components/timeline/TimelineTrack.tsx`
- `src/screens/ads/components/PlayerPanel.tsx`

Work:

- Verify marker drag, drop, snapping, playback-plan updates, and active segment transitions together.
- Confirm passive alignment, autoscroll, playhead motion, and waveform rendering all still cooperate.
- Remove any obsolete logs or preview-only scaffolding that are no longer needed.

Exit criteria:

- Timeline drag, playback, and player behavior are stable together.
- No known drag-factor, drop mismatch, or playback-plan flicker regressions remain.

Completed work:

- Cleared the `src/pages/utils` typecheck blocker by moving the shared `cn()` helper to `src/lib/utils.ts` and repointing imports.
- Re-ran integrated verification across the workspace.
- `npx tsc --noEmit` now passes.
- Cleaned the remaining shared UI/hook lint blockers and the flagged image sites in the touched workspace paths.
- `npm run lint` now passes.

## Verification Checklist

Run these checks as the corresponding diffs land:

- Small drag on a marker moves it only a small visual distance.
- Dragging near viewport edges autoscrolls without slingshot behavior.
- Dropping a marker leaves it where the preview showed it.
- Dragging left-to-right over another marker does not trigger premature snap.
- After a drop, the playback plan and visible marker positions do not flicker.
- Weekly Plays, Live preview, and sidebar icons match the recovered structure.
- Marker grips and playhead grip match the intended final look.
- A/B results follow the user's selected ad order.
- Waveform generation works for ready HLS-backed assets.
- `/import` uses the modal-first upload flow and waits for ready status before linking.

## Working Convention

Before starting each implementation batch:

- read the relevant diff in this file
- keep the change scoped to that diff
- update the diff status here when the batch is complete
- note any newly discovered dependencies here before moving on

## Active Recovery Checklist

1. Restore the custom player transport icons in `src/screens/ads/components/PlayerPanel.tsx` by reusing `src/screens/ads/components/player/PlayerVectorIcons.tsx` and preserving the recovered HLS quality menu, buffering state, and hold-to-seek behavior.
2. Rebuild the first A/B picker modal in `src/screens/ads/components/Overlays.tsx` to match Figma node `1:2783`, including the `244px` left pane, `629x129` cards, compact selected rows, and custom modal vectors.
3. Add dedicated A/B dialog tokens in `src/screens/ads/constants.ts` so the picker and results modals stop inheriting the compressed shared modal geometry.
4. Implement the second-step randomized A/B results modal for Figma node `1:2115` and move final marker creation or update to that confirm action.
5. Persist the A/B winner through `preferredAdSelections` in `src/screens/Index.tsx` without changing the timeline marker schema.
6. Verify `PlayerPanel`, `Overlays`, and `UploadMediaModal` with `eslint`, `tsc`, and live browser checks before touching any other editor systems.
