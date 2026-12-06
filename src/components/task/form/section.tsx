import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * One numbered section of the task composer. The number is decorative; the
 * heading carries the structure for assistive tech.
 */
export function FormSection({
  index,
  title,
  hint,
  aside,
  children,
  className,
}: {
  index: number;
  title: string;
  hint?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const headingId = `task-section-${index}`;

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "scroll-mt-24 rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#FFD50D]/25 text-xs font-bold tabular-nums text-[#7a5900] dark:bg-[#FFC800]/15 dark:text-[#FFD50D]"
        >
          {String(index).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold tracking-tight" id={headingId}>
              {title}
            </h2>
            {aside}
          </div>
          {hint ? (
            <p className="mt-1 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
              {hint}
            </p>
          ) : null}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}
