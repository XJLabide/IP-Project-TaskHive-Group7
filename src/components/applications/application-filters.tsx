"use client";

import {
  applicationFilterOptions,
  countForApplicationFilter,
  type ApplicationCounts,
  type ApplicationFilterId,
} from "@/lib/applications/ui";
import { cn } from "@/lib/utils";

export function ApplicationFilters({
  value,
  counts,
  onChange,
}: {
  value: ApplicationFilterId;
  counts: ApplicationCounts;
  onChange: (filter: ApplicationFilterId) => void;
}) {
  return (
    <div
      aria-label="Filter applications by status"
      className="flex flex-wrap gap-2"
      role="group"
    >
      {applicationFilterOptions.map((option) => {
        const selected = option.id === value;
        const count = countForApplicationFilter(option.id, counts);

        return (
          <button
            aria-label={`${option.label}, ${count} ${
              count === 1 ? "application" : "applications"
            }`}
            aria-pressed={selected}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D]",
              selected
                ? "border-[#FFC800] bg-[#FFD50D]/25 text-zinc-950 dark:bg-[#FFC800]/20 dark:text-[#FFD50D]"
                : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-100",
            )}
            key={option.id}
            onClick={() => onChange(option.id)}
            type="button"
          >
            {option.label}
            <span
              className={cn(
                "rounded-full px-1.5 text-[10px] font-semibold tabular-nums",
                selected
                  ? "bg-white/70 text-zinc-900 dark:bg-zinc-950/30 dark:text-[#FFD50D]"
                  : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300",
              )}
            >
              {count}
            </span>
          </button>
        );
      })}
    </div>
  );
}
