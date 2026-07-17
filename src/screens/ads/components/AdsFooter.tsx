export function AdsFooter() {
  return (
    <footer className="flex h-[var(--ads-footer-h)] shrink-0 items-center justify-between gap-2 border-t border-border bg-background/80 px-[var(--ads-page-px)] text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-muted-foreground backdrop-blur-xl">
      <span className="truncate font-mono text-[10px] uppercase tracking-[0.18em]">ad ops for the void</span>
      <div className="flex items-center gap-2 text-foreground">
        <div className="flex h-[var(--ads-box-27h)] w-[var(--ads-box-35w)] items-center justify-center rounded-sm border border-null-green/30 bg-null-selection">
          <div className="h-[var(--ads-box-13h)] w-[var(--ads-box-18w)] rotate-45 rounded-[3px] border border-null-green bg-null-green/15" />
        </div>
        <span className="font-mono text-[length:var(--ads-brand-size)] font-bold leading-[var(--ads-brand-leading)] tracking-[-0.05em] text-null-green">nullpod</span>
      </div>
    </footer>
  );
}
