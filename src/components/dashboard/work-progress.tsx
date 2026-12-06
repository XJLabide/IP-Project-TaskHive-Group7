import { cn } from "@/lib/utils";
import type { UiTaskStatus } from "@/lib/tasks/types";
import { workPhase } from "@/lib/dashboard/work";

/**
 * Small phase track for in-progress work. The status chip next to it carries
 * the exact status, so the track never needs labels of its own.
 */
export function WorkProgress({
  status,
  className,
}: {
  status: UiTaskStatus;
  className?: string;
}) {
  const phase = workPhase(status);
  if (phase === null) return null;

  const completed = status === "completed";

  return (
    <span
      aria-hidden="true"
      className={cn("inline-flex shrink-0 items-center gap-1", className)}
    >
      {Array.from({ length: 5 }, (_, index) => (
        <span
          className={cn(
            "h-1 w-5 rounded-full sm:w-6",
            index < phase || completed
              ? "bg-[#FFC800]"
              : index === phase
                ? "bg-[#FFC800]/55"
                : "bg-zinc-200 dark:bg-zinc-800",
          )}
          key={index}
        />
      ))}
    </span>
  );
}
