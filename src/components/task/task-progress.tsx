import { CircleAlert } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TaskLifecycleStatus } from "@/lib/tasks/lifecycle";
import { progressStages, taskProgress } from "@/lib/tasks/progress";

/**
 * Compact progress track for the task summary. Phases are short nouns and the
 * badge beside the title carries the exact status, so the page never names one
 * state two ways. The action panel explains what happens next.
 */
export function TaskProgress({
  status,
  className,
}: {
  status: TaskLifecycleStatus;
  className?: string;
}) {
  const progress = taskProgress(status);

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
          Progress
        </h2>
        {progress.kind === "tracked" ? (
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            <span className="tabular-nums">
              Step {progress.stageIndex + 1} of {progress.total}
            </span>
            <span className="sm:hidden"> · {progress.stage.label}</span>
          </p>
        ) : null}
      </div>

      {progress.kind === "tracked" ? (
        <ol aria-label="Task progress" className="mt-3 grid grid-cols-5 gap-1.5">
          {progressStages.map((stage, index) => {
            const state =
              index < progress.stageIndex
                ? "done"
                : index === progress.stageIndex
                  ? "current"
                  : "upcoming";

            return (
              <li
                aria-current={state === "current" ? "step" : undefined}
                className="grid gap-2"
                key={stage.id}
              >
                <span
                  className={cn(
                    "h-1.5 rounded-full",
                    state === "done"
                      ? "bg-[#FFC800]"
                      : state === "current"
                        ? "bg-[#FFC800]/55"
                        : "bg-zinc-200 dark:bg-zinc-800",
                  )}
                />
                <span
                  className={cn(
                    "sr-only text-xs leading-4 sm:not-sr-only",
                    state === "current"
                      ? "font-semibold text-zinc-950 dark:text-zinc-50"
                      : "text-zinc-500 dark:text-zinc-400",
                  )}
                >
                  {stage.label}
                </span>
              </li>
            );
          })}
        </ol>
      ) : (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-800 dark:bg-zinc-950/40">
          <CircleAlert
            aria-hidden="true"
            className="mt-0.5 h-4 w-4 shrink-0 text-[#D19300] dark:text-[#FFD50D]"
          />
          <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">
            <span className="font-semibold text-zinc-950 dark:text-zinc-50">
              {progress.label}.
            </span>{" "}
            {progress.body}
          </p>
        </div>
      )}
    </div>
  );
}
