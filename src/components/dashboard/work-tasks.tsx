"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/dashboard/status-chip";
import { WorkList, WorkSection } from "./work-section";
import {
  filterTasks,
  taskAction,
  taskFilters,
  type TaskFilterId,
} from "@/lib/dashboard/work";
import { formatMoney, taskStatusTone } from "@/lib/dashboard/ui";
import { categoryPhoto } from "@/lib/tasks/category-art";
import { workStatusLabel } from "@/lib/dashboard/work";
import type { DashboardAction, DashboardTask } from "@/lib/dashboard/data";
import { cn } from "@/lib/utils";

const visibleLimit = 6;

const titleClass =
  "font-semibold text-zinc-950 decoration-transparent underline-offset-4 hover:text-[#D19300] hover:underline hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-50 dark:hover:text-[#FFD50D]";

/** Every task the viewer posted, filterable without leaving the page. */
export function WorkTasks({
  rows,
  actions,
}: {
  rows: DashboardTask[];
  actions: DashboardAction[];
}) {
  const [filter, setFilter] = useState<TaskFilterId>("all");
  const [expanded, setExpanded] = useState(false);

  if (rows.length === 0) return null;

  const actionByTask = new Map(actions.map((action) => [action.taskId, action]));
  const filters = taskFilters(rows);
  const filtered = filterTasks(rows, filter);
  const visible = expanded ? filtered : filtered.slice(0, visibleLimit);

  return (
    <WorkSection
      action={
        <div aria-label="Filter tasks" className="flex flex-wrap gap-1.5" role="group">
          {filters.map((item) => {
            const selected = filter === item.id;
            return (
              <button
                aria-pressed={selected}
                className={cn(
                  "h-8 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D]",
                  selected
                    ? "border-[#FFC800] bg-[#FFC800] text-zinc-950"
                    : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-500",
                )}
                key={item.id}
                onClick={() => {
                  setFilter(item.id);
                  setExpanded(false);
                }}
                type="button"
              >
                {item.label}{" "}
                <span className="tabular-nums opacity-70">{item.count}</span>
              </button>
            );
          })}
        </div>
      }
      count={rows.length}
      id="my-tasks"
      title="My tasks"
    >
      <WorkList>
        {visible.length === 0 ? (
          <li className="p-5 text-sm text-zinc-500 dark:text-zinc-400">
            No tasks in this view.
          </li>
        ) : (
          visible.map((task) => {
            const next = taskAction(task, actionByTask.get(task.id));
            const offers =
              task.awaitingReview > 0
                ? ` · ${task.awaitingReview} ${task.awaitingReview === 1 ? "offer" : "offers"}`
                : "";

            return (
              <li
                className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-3 p-4 sm:p-5 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center"
                key={task.id}
              >
                <span className="relative h-12 w-12 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
                  <Image
                    alt=""
                    className="object-cover"
                    fill
                    sizes="48px"
                    src={categoryPhoto(task.category)}
                  />
                </span>

                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link className={titleClass} href={task.href}>
                      {task.title}
                    </Link>
                    <StatusChip tone={taskStatusTone(task.status)}>
                      {workStatusLabel(task.status)}
                    </StatusChip>
                  </div>
                  <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                    {task.category}
                    {offers}
                  </p>
                </div>

                <div className="col-span-2 flex items-center justify-between gap-3 md:col-span-1 md:flex-col md:items-end">
                  <p className="text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {task.budgetCents > 0 ? formatMoney(task.budgetCents) : "No price"}
                  </p>
                  <Button
                    asChild
                    size="sm"
                    variant={next.primary ? "default" : "outline"}
                  >
                    <Link href={next.href}>{next.label}</Link>
                  </Button>
                </div>
              </li>
            );
          })
        )}
      </WorkList>

      {filtered.length > visibleLimit ? (
        <div className="mt-3 flex justify-center">
          <Button
            onClick={() => setExpanded((value) => !value)}
            size="sm"
            type="button"
            variant="ghost"
          >
            {expanded ? "Show less" : `Show all ${filtered.length} tasks`}
          </Button>
        </div>
      ) : null}
    </WorkSection>
  );
}
