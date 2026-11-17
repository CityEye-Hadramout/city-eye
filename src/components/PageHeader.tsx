import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow: string; title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="relative overflow-hidden border-b border-border bg-city-grid">
      <div className="pointer-events-none absolute inset-0 bg-radial-glow" />
      <div className="relative mx-auto flex max-w-7xl flex-col gap-4 px-4 py-10 sm:px-6 md:flex-row md:items-end md:justify-between">
        <div className="animate-fade-up space-y-2">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-primary">{eyebrow}</p>
          <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
          {description && <p className="max-w-2xl leading-7 text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}
