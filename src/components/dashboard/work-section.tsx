import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Shared section heading for My Work: title, count, optional controls. */
export function WorkSection({
  id,
  title,
  count,
  action,
  children,
  className,
}: {
  id: string;
  title: string;
  count: number;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className={cn("scroll-mt-6", className)} id={id}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <h2
            className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            id={`${id}-title`}
          >
            {title}
          </h2>
          <span
            aria-label={`${count} ${title.toLowerCase()}`}
            className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-zinc-100 px-2 text-xs font-semibold tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
          >
            {count}
          </span>
        </div>
        {action}
      </div>
      <div className="mt-3">{children}</div>
    </section>
  );
}

/** The bordered list surface every My Work section shares. */
export function WorkList({ children }: { children: ReactNode }) {
  return (
    <ul className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
      {children}
    </ul>
  );
}
