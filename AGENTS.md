<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.

<!-- END:nextjs-agent-rules -->

## Working Preferences

- Default to building after a brief inspection instead of staying in planning mode. If a plan is needed, save it in-repo and continue executing.
- Keep explicit progress tracking and do not drift from the requested scope. Do not mark work complete early.
- For Figma-driven work, inspect the exact node/subtree being implemented and match the real child structure, spacing, layering, vectors, and sizing instead of approximating from the parent screen.
- Desktop fidelity comes first. Do not spend time on mobile adaptations unless explicitly requested.
- Prefer dedicated components for materially different UI pieces or marker variants. Avoid one generic visual component when the design has distinct subtrees.
- Props for sibling components should be similar in shape but not identical by default. Each component should receive the specific IDs/data it needs and derive thumbnails, ads, waveform data, etc. from shared state/query results.
- Centralize layout and sizing decisions in named constants/tokens. Avoid scattering raw magic numbers or inventing fake global scaling models.
- For timeline/editor interactions, prefer duration-driven, pixel-based geometry. Marker start time should anchor the marker's left edge unless the design explicitly indicates otherwise.
- For drag interactions, keep the dragged element visually local and smooth. Use lightweight preview state for surrounding layout reactions, and only commit main state on drop.
- When a modal presents a choice, prefer explicit local selection plus a confirm button over immediate branching on option click.
- Add concise structural comments in touched files where they help track component roles, layout layers, or data flow.
- When a plan is requested, prefer a diff-by-diff, file-by-file execution plan that states the exact files, responsibilities, and behavioral changes before implementation.
- For large UI refactors, separate the work into explicit batches/diffs and keep later diffs dependent on earlier ones instead of mixing concerns.
- When working in a read-only/planning phase, stay analytical. When the user says `go` or an explicit system/runtime handoff switches from plan/read-only to build mode, start implementing immediately rather than repeating the plan.
- Save substantial plans in-repo when useful, then continue execution from that saved plan instead of restating it repeatedly.
- If UI semantics are questionable, include a diagnostics pass that identifies which elements should be real buttons/components and which currently misuse button semantics.
- When the user explicitly requests progressive git commits, create a commit at each real implementation milestone instead of batching multiple milestones into one large commit.

## Examples and Counterexamples

- Diff-by-diff planning
  - Example: "Diff 1: `src/screens/Index.tsx` fetch waveform data and pass `samples`, `samplesPerSecond`, and `durationMs` into `TimelinePanel`. Diff 2: `TimelinePanel.tsx` removes mock waveform sourcing and computes track width from duration."
  - Counterexample: "I’ll refactor the timeline and clean things up." 

- Large refactors in batches
  - Example: "Batch 1 is data flow, batch 2 is px-based geometry, batch 3 is ruler/scrollbar fidelity."
  - Counterexample: changing API shape, drag behavior, SVG fidelity, and modal flow all in one unstructured pass.

- Plan-to-build handoff
  - Example: after the user says `go`, immediately start editing files and running verification.
  - Counterexample: repeating the same plan again after `go` instead of implementing it.

- Exact Figma subtree matching
  - Example: inspect the specific marker node and reproduce its actual icon box, grip vector, thumbnail frame, and spacing.
  - Counterexample: approximating from the parent screen and reusing a generic marker body because it looks close enough.

- Tokenized layout decisions
  - Example: add `--ads-track-content-inset-x` and `TIMELINE_DROP_SNAP_THRESHOLD_PX` in `constants.ts` and consume them from components.
  - Counterexample: scattering raw `calc(...)`, `8px`, `12px`, or hard-coded ratios across multiple files.

- Timeline geometry model
  - Example: derive marker placement from `timeMs -> startPct/startPx`, marker width from ad duration, and track width from video duration plus px/sec.
  - Counterexample: fixed fake durations, center-anchored markers, or track width based on a static artboard assumption.

- Drag behavior
  - Example: keep the dragged marker body local and smooth, use a lightweight preview for pink-fill reactions, and commit the main state only on drop.
  - Counterexample: rewriting the full marker list in shared state on every pointer move.

- Modal choice flow
  - Example: clicking a marker-kind row only updates local radio state, and `Select marker` is the only action that advances the flow.
  - Counterexample: clicking an option immediately opens the next modal or creates a marker before explicit confirmation.

- Semantic UI diagnostics
  - Example: report that a clickable icon+text row should be a real button, while a purely decorative wrapper should not be one.
  - Counterexample: silently preserving incorrect semantics or converting everything into buttons without checking intent.

## Anti-Patterns To Avoid

- Do not turn the whole page into a fake artboard with global viewport scaling when the UI should behave like a real app layout.
- Do not keep the track, ruler, and custom scrollbar in separate horizontal coordinate systems. They should share one viewport.
- Do not push the entire marker list through shared state on every drag frame. Keep drag visuals local and use only lightweight preview state for surrounding reactions.
- Do not use live snapped positions for the dragged marker body when the intended behavior is free drag with snap on drop.
- Do not use one preview anchor for two jobs. If preview blocking and final drop behavior differ, model them separately.
- Do not leave stale fake timeline data in place, such as hard-coded tick labels or hard-coded fallback durations, once real duration/data flow exists.
- Do not approximate exact vectors with generic circles, remote placeholders, or unrelated icons when the real SVG/path data is available.
- Do not let modal layers rely on default stacking assumptions when timeline/playhead layers have elevated z-index values. Set the modal stack explicitly above them.
- Do not solve internal spacing problems with fake spacer blocks when the row/layout should be rebuilt with real flex priorities and truncation.
