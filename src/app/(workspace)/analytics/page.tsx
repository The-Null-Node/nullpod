export default function AnalyticsPage() {
  return (
    <div className="space-y-8 p-6 sm:p-8">
      <section>
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-null-green">
          Analytics
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
          Signal overview
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Delivery, retention, and creative performance will resolve here as streams publish.
        </p>
      </section>
      <section className="rounded-null-lg border border-border bg-null-surface p-6 shadow-null-sm">
        <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">
          <span className="h-2 w-2 animate-null-pulse rounded-full bg-null-green shadow-null-glow" />
          Awaiting live signal
        </div>
      </section>
    </div>
  );
}
