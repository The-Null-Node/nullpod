export function AdsFooter() {
  return (
    <footer className="flex h-[var(--ads-footer-h)] shrink-0 items-center justify-between gap-2 border-t border-border bg-background px-[var(--ads-page-px)] text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-muted-foreground">
      <span className="truncate">Video first podcasts</span>
      <div className="flex items-center gap-2 text-foreground">
        <div className="flex h-[var(--ads-box-27h)] w-[var(--ads-box-35w)] items-center justify-center rounded-sm border border-border bg-panel">
          <div className="h-[var(--ads-box-13h)] w-[var(--ads-box-18w)] rotate-45 rounded-[3px] border border-foreground/60 bg-background" />
        </div>
        <span className="text-[length:var(--ads-brand-size)] font-bold leading-[var(--ads-brand-leading)]">Vidpod</span>
      </div>
    </footer>
  );
}
