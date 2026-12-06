import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

/** Shared surface for the dashboard's right rail. */
export function RailCard({
  id,
  title,
  icon: Icon,
  action,
  children,
  className,
}: {
  id: string;
  title: string;
  icon?: LucideIcon;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(
        "overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900",
        className,
      )}
      id={id}
    >
      <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
        <h2
          className="flex min-w-0 items-center gap-2 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
          id={`${id}-title`}
        >
          {Icon ? (
            <Icon
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-[#D19300] dark:text-[#FFD50D]"
            />
          ) : null}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}
