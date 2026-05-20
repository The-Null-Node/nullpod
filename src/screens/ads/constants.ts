import type { MarkerType } from "./types";

// Desktop ads workspace tokens. These preserve the Figma hierarchy without
// turning the page into a globally scaled artboard.
export const adsLayoutVars: Record<string, string> = {
  "--ads-header-h": "72px",
  "--ads-footer-h": "72px",
  "--ads-sidebar-w": "248px",
  "--ads-page-max": "1080px",
  "--ads-page-px": "36px",
  "--ads-page-py": "20px",
  "--ads-gap-x": "22px",
  "--ads-gap-y": "18px",
  "--ads-card-h": "384px",
  "--ads-timeline-min-h": "208px",
  "--ads-player-preview-h": "274px",
  "--ads-player-aspect": "724 / 392",
  "--ads-markers-w": "290px",
  "--ads-track-frame-h": "112px",
  "--ads-track-content-inset-x": "5px",
  "--ads-track-content-inset-y": "5px",
  "--ads-track-shell-h":
    "calc(var(--ads-track-frame-h) + var(--ads-playhead-overhang))",
  "--ads-title-w": "520px",
  "--ads-launcher-card-h": "420px",
  "--ads-launcher-hero-h": "252px",
  "--ads-panel-p": "20px",
  "--ads-dialog-p": "22px",
  "--ads-dialog-create-w": "324px",
  "--ads-dialog-picker-w": "690px",
  "--ads-dialog-results-w": "404px",
  "--ads-dialog-create-modal-w": "392px",
  "--ads-dialog-create-modal-p": "27px",
  "--ads-dialog-create-row-h": "60px",
  "--ads-dialog-upload-w": "628px",
  "--ads-dialog-upload-shell-p": "27px",
  "--ads-dialog-upload-header-gap": "20px",
  "--ads-dialog-upload-section-gap": "20px",
  "--ads-dialog-upload-grid-gap": "16px",
  "--ads-dialog-upload-field-gap": "8px",
  "--ads-dialog-upload-footer-gap": "14px",
  "--ads-dialog-upload-status-gap": "10px",
  "--ads-dialog-upload-close-hit": "32px",
  "--ads-dialog-upload-control-h": "44px",
  "--ads-dialog-upload-textarea-min-h": "112px",
  "--ads-dialog-ab-shell-p": "27px",
  "--ads-dialog-ab-picker-w": "838px",
  "--ads-dialog-ab-results-w": "490px",
  "--ads-dialog-ab-pane-w": "208px",
  "--ads-dialog-ab-content-w": "555px",
  "--ads-dialog-ab-card-w": "535px",
  "--ads-dialog-ab-card-h": "110px",
  "--ads-dialog-ab-compact-h": "61px",
  "--ads-dialog-ab-results-content-w": "436px",
  "--ads-dialog-ab-results-card-h": "110px",
  "--ads-dialog-ab-thumb-w": "117px",
  "--ads-dialog-ab-thumb-h": "89px",
  "--ads-dialog-ab-compact-thumb": "41px",
  "--ads-dialog-ab-grid-gap": "20px",
  "--ads-dialog-ab-section-gap": "20px",
  "--ads-dialog-ab-list-gap": "14px",
  "--ads-dialog-ab-card-px": "10px",
  "--ads-dialog-ab-card-pr": "14px",
  "--ads-dialog-max-h": "90dvh",
  "--ads-brand-size": "17px",
  "--ads-brand-leading": "24px",
  "--ads-title-size": "22px",
  "--ads-title-leading": "28px",
  "--ads-nav-size": "17px",
  "--ads-nav-leading": "24px",
  "--ads-body-size": "12px",
  "--ads-body-leading": "18px",
  "--ads-small-size": "10px",
  "--ads-small-leading": "14px",
  "--ads-badge-size": "9px",
  "--ads-badge-leading": "12px",
  "--ads-overlay-pad": "16px",
  "--ads-control-gap": "14px",
  "--ads-gap-24": "16px",
  "--ads-gap-18": "12px",
  "--ads-gap-12": "8px",
  "--ads-sidebar-top-group-gap": "20px",
  "--ads-sidebar-nav-gap": "12px",
  "--ads-sidebar-group-gap": "5vh",
  "--ads-sidebar-widget-gap": "16px",
  "--ads-sidebar-utility-gap": "16px",
  "--ads-sidebar-switch-h": "18px",
  "--ads-sidebar-switch-w": "32px",
  "--ads-sidebar-switch-thumb": "14px",
  "--ads-box-35w": "24px",
  "--ads-box-27h": "19px",
  "--ads-box-18w": "12px",
  "--ads-box-13h": "9px",
  "--ads-size-8": "6px",
  "--ads-size-10": "7px",
  "--ads-size-12": "8px",
  "--ads-size-14": "10px",
  "--ads-size-16": "11px",
  "--ads-size-18": "12px",
  "--ads-size-22": "15px",
  "--ads-size-36": "25px",
  "--ads-size-40": "28px",
  "--ads-size-44": "30px",
  "--ads-size-100": "70px",
  "--ads-size-105": "74px",
  "--ads-size-135": "94px",
  "--ads-size-154": "108px",
  "--ads-size-438": "300px",
  "--ads-size-122w": "84px",
  "--ads-size-138w": "96px",
  "--ads-size-245w": "172px",
  "--ads-size-439w": "206px",
  "--ads-size-36w": "25px",
  "--ads-size-22w": "15px",
  "--ads-size-18w": "12px",
  "--ads-size-16w": "11px",
  "--ads-size-14w": "10px",
  "--ads-size-12w": "8px",
  "--ads-chip-px": "16px",
  "--ads-chip-py": "10px",
  "--ads-row-px": "12px",
  "--ads-row-py": "8px",
  "--ads-track-top": "8px",
  "--ads-track-h": "96px",
  "--ads-playhead-overhang": "39px",
  "--ads-playhead-handle-size": "32px",
  "--ads-playhead-handle-padding": "8px",
  "--ads-playhead-grip-size": "16px",
  "--ads-playhead-line-offset": "24px",
  "--ads-playhead-line-width": "2px",
  "--ads-toolbar-gap": "16px",
  "--ads-toolbar-w": "180px",
};

// Timeline geometry comes directly from the desktop Figma track (`1:1878`).
export const TIMELINE_TRACK_WIDTH_PX = 1168;
export const TIMELINE_TRACK_HEIGHT_PX = 128;
export const TIMELINE_SEQUENCE_GAP_PX = 2;
export const TIMELINE_WAVEFORM_MAX_HEIGHT_RATIO = 0.5;
export const TIMELINE_BASE_PIXELS_PER_SECOND = 0.6;
export const TIMELINE_WAVEFORM_SAMPLES_PER_SECOND = 3;
export const TIMELINE_WAVEFORM_BAR_WIDTH_PX = 2.3898;
export const TIMELINE_WAVEFORM_BAR_GAP_PX = 5.6102;
export const TIMELINE_WAVEFORM_HEIGHT_SCALE = 2;
export const TIMELINE_MIN_TRACK_WIDTH_PX = 640;
export const TIMELINE_SCROLLBAR_ACTIVE_RATIO = 335 / 1168;
export const TIMELINE_TRACK_CONTENT_INSET_PX = 5;
export const TIMELINE_DROP_SNAP_THRESHOLD_PX = 6;
export const TIMELINE_RULER_MINOR_TICKS_AT_FULL_ZOOM = 16;
export const TIMELINE_RULER_MIN_MINOR_TICK_SPACING_PX = 14;
export const TIMELINE_AUTOSCROLL_TRIGGER_RATIO = 0.1;
export const TIMELINE_AUTOSCROLL_MIN_STEP_PX = 4;
export const TIMELINE_AUTOSCROLL_MAX_STEP_PX = 18;

export const TIMELINE_MARKER_WIDTH_PX: Record<MarkerType, number> = {
  Auto: 42,
  Static: 65.4832763671875,
  "A/B": 40.516719818115234,
};

export const TIMELINE_MIN_MARKER_WIDTH_PX: Record<MarkerType, number> = {
  Auto: 28,
  Static: 44,
  "A/B": 28,
};

export const formatTime = (timeMs: number) => {
  const total = Math.floor(timeMs / 1000);
  const hh = String(Math.floor(total / 3600)).padStart(2, "0");
  const mm = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
};
