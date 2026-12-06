"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BriefcaseBusiness } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/dashboard/status-chip";
import { WorkList, WorkSection } from "./work-section";
import { roleWorkRows, type DashboardRoleView, type WorkRow } from "@/lib/dashboard/dashboard-view";
import { formatMoney } from "@/lib/dashboard/ui";
import { categoryPhoto } from "@/lib/tasks/category-art";
import { cn } from "@/lib/utils";

const visibleLimit = 5;

const roleFilters: Array<{ id: DashboardRoleView; label: string }> = [
  { id: "all", label: "All" },
  { id: "poster", label: "As Poster" },
  { id: "worker", label: "As Tasker" },
];

const titleClass =
  "font-semibold text-zinc-950 decoration-transparent underline-offset-4 hover:text-[#D19300] hover:underline hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-50 dark:hover:text-[#FFD50D]";

/** One row per task the viewer is involved in, filterable by their role. */
export function WorkOverview({ rows }: { rows: WorkRow[] }) {
  const [role, setRole] = useState<DashboardRoleView>("all");
  const filtered = roleWorkRows(rows, role);
  const visible = filtered.slice(0, visibleLimit);

  return (
    <WorkSection
      action={
        <div aria-label="Filter your work" className="flex flex-wrap gap-1.5" role="group">
          {roleFilters.map((item) => {
            const selected = item.id === role;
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
                onClick={() => setRole(item.id)}
                type="button"
              >
                {item.label}
              </button>
            );
          })}
        </div>
      }
      count={rows.length}
      id="your-work"
      title="Your work"
    >
      <WorkList>
        {visible.length === 0 ? (
          <li className="p-5 text-sm text-zinc-500 dark:text-zinc-400">
            No work in this view yet.
          </li>
        ) : (
          visible.map((row) => (
            <li
              className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-3 p-4 sm:p-5 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center"
              key={row.taskId}
            >
              {row.category ? (
                <span className="relative h-12 w-12 overflow-hidden rounded-xl bg-zinc-100 dark:bg-zinc-800">
                  <Image
                    alt=""
                    className="object-cover"
                    fill
                    sizes="48px"
                    src={categoryPhoto(row.category)}
                  />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className="grid h-12 w-12 place-items-center rounded-xl bg-[#FFD50D]/15 text-[#9A6500] dark:bg-[#FFC800]/10 dark:text-[#FFD50D]"
                >
                  <BriefcaseBusiness className="h-5 w-5" />
                </span>
              )}

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Link className={titleClass} href={row.href}>
                    {row.title}
                  </Link>
                  <StatusChip tone={row.tone}>{row.statusLabel}</StatusChip>
                </div>
                <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {[
                    row.category ?? "Assignment",
                    row.offers > 0
                      ? `${row.offers} ${row.offers === 1 ? "offer" : "offers"}`
                      : null,
                    row.role === "tasker" ? "As Tasker" : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>

              <div className="col-span-2 flex items-center justify-between gap-3 md:col-span-1 md:flex-col md:items-end">
                <div className="md:text-right">
                  <p className="text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {row.amountCents !== null ? formatMoney(row.amountCents) : "No price"}
                  </p>
                  {row.amountCents !== null ? (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {row.amountLabel}
                    </p>
                  ) : null}
                </div>
                <Button
                  asChild
                  size="sm"
                  variant={row.action.primary ? "default" : "outline"}
                >
                  <Link href={row.action.href}>{row.action.label}</Link>
                </Button>
              </div>
            </li>
          ))
        )}
      </WorkList>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          {filtered.length > visible.length
            ? `Showing ${visible.length} of ${filtered.length}`
            : null}
        </p>
        <Link
          className="inline-flex items-center gap-1 text-sm font-semibold text-zinc-700 underline-offset-4 hover:text-[#D19300] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-300 dark:hover:text-[#FFD50D]"
          href="/my-work"
        >
          All work
          <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      </div>
    </WorkSection>
  );
}
