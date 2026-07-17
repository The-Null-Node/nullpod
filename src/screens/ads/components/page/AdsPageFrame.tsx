import type { ReactNode } from "react";

export function AdsPageFrame({
  eyebrow,
  title,
  description,
  trailing,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: string;
  trailing?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto flex min-h-full w-full max-w-[var(--ads-page-max)] flex-col px-[var(--ads-page-px)] py-[var(--ads-page-py)]">
      <div className="mb-[var(--ads-gap-y)] flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="font-mono text-[length:var(--ads-small-size)] font-semibold uppercase tracking-[0.18em] text-null-green">
            {eyebrow}
          </p>
          <h1 className="mt-3 max-w-[42rem] text-[length:var(--ads-title-size)] font-bold leading-[var(--ads-title-leading)] tracking-tight text-foreground">
            {title}
          </h1>
          {description && (
            <p className="mt-3 max-w-[44rem] text-[length:var(--ads-body-size)] font-semibold leading-[calc(var(--ads-body-leading)+2px)] text-muted-foreground">
              {description}
            </p>
          )}
        </div>
        {trailing && <div className="shrink-0">{trailing}</div>}
      </div>

      <div className="space-y-6">{children}</div>
    </div>
  );
}
