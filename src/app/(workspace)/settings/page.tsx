export default function SettingsPage() {
  return (
    <div className="space-y-8 p-6 sm:p-8">
      <section>
        <p className="font-mono text-xs font-semibold uppercase tracking-[0.18em] text-null-green">
          Settings
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-foreground">
          Workspace configuration
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Runtime defaults, publishing rules, and team access live at this boundary.
        </p>
      </section>
      <section className="rounded-null-lg border border-border bg-null-surface p-6 shadow-null-sm">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-null-faint">
          Configuration surface reserved
        </p>
      </section>
    </div>
  );
}
