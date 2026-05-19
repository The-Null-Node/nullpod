export function WeeklyPlaysSection() {
  return (
    <div className="flex w-full shrink-0 flex-col items-center gap-[var(--ads-sidebar-widget-gap)]">
      <div className="w-full rounded-2xl border border-border bg-panel p-4 shadow-soft">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="border-b border-dashed border-[#D4D4D8] pb-0.5">
              <p className="text-[length:var(--ads-body-size)] font-semibold leading-[var(--ads-body-leading)] text-foreground">
                Weekly plays
              </p>
            </div>
            <p className="text-[length:var(--ads-brand-size)] font-extrabold leading-[var(--ads-brand-leading)] tracking-tight text-foreground">
              738,849
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-positive">↑</span>
            <span className="text-[length:var(--ads-body-size)] font-bold leading-[var(--ads-body-leading)] text-muted-foreground">
              17%
            </span>
          </div>
        </div>

        <div className="h-[var(--ads-size-100)] w-full overflow-hidden rounded-xl bg-chart-bg">
          <svg viewBox="0 0 224 90" className="h-full w-full" fill="none" aria-hidden="true" preserveAspectRatio="none">
            <path d="M74.5 41.37L37.625 30.13L0 67.63V92.87H224V3.13L186.504 21.13L149.187 57.63L113.75 24.13L74.5 41.37Z" fill="url(#weeklyPlaysGradient)" />
            <path d="M0 67.63L37.8993 30.13L74.5 40.87L114 20.87L149 54.37L186.504 17.37L224 0.37" stroke="hsl(var(--positive))" strokeWidth="2" strokeLinecap="round" />
            <defs>
              <linearGradient id="weeklyPlaysGradient" x1="154.75" y1="50.37" x2="150.109" y2="113.027" gradientUnits="userSpaceOnUse">
                <stop stopColor="hsl(var(--positive))" stopOpacity="0.34" />
                <stop offset="1" stopColor="white" stopOpacity="0" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="h-2 w-6 rounded-full bg-[#71717A]" />
        <div className="size-2 rounded-full bg-[#D4D4D8]" />
        <div className="size-2 rounded-full bg-[#D4D4D8]" />
      </div>
    </div>
  );
}
