"use client";

import { useId } from "react";
import { TaskCard } from "@/components/task/task-card";
import type { TaskSummary } from "@/lib/tasks/types";

/**
 * The live card preview. It is rendered from real form values, so empty fields
 * read as empty instead of inventing sample content.
 */
export function TaskPreview({ task }: { task: TaskSummary }) {
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold" id={headingId}>
          Tasker preview
        </h2>
        <span className="rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-semibold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
          Not published
        </span>
      </div>
      <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
        How your task appears in Browse. The exact address stays hidden until
        payment succeeds and an assignment is active.
      </p>
      <div className="mt-4">
        <TaskCard preview task={task} variant="browse" />
      </div>
    </section>
  );
}
