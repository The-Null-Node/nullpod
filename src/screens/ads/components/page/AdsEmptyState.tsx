export function AdsEmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-3xl border border-border bg-panel px-6 py-8 text-center shadow-soft">
      <h2 className="text-[length:var(--ads-body-size)] font-bold uppercase tracking-[0.16em] text-foreground">
        {title}
      </h2>
      <p className="mx-auto mt-3 max-w-[34rem] text-[length:var(--ads-small-size)] font-semibold leading-[var(--ads-small-leading)] text-muted-foreground">
        {description}
      </p>
    </div>
  );
}
