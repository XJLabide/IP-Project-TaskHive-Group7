import Link from "next/link";
import { BriefcaseBusiness, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/dashboard/status-chip";
import { WorkList, WorkSection } from "./work-section";
import { WorkProgress } from "./work-progress";
import { assignmentMoney, workStatusLabel } from "@/lib/dashboard/work";
import { taskStatusTone } from "@/lib/dashboard/ui";
import type { DashboardAssignment } from "@/lib/dashboard/data";

const titleClass =
  "font-semibold text-zinc-950 decoration-transparent underline-offset-4 hover:text-[#D19300] hover:underline hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-50 dark:hover:text-[#FFD50D]";

/** Paid work in progress, as Poster or as the Tasker. */
export function WorkInProgress({ rows }: { rows: DashboardAssignment[] }) {
  if (rows.length === 0) return null;

  return (
    <WorkSection count={rows.length} id="in-progress" title="In progress">
      <WorkList>
        {rows.map((row) => {
          const RoleIcon = row.role === "poster" ? BriefcaseBusiness : Wrench;
          const money = assignmentMoney(row);

          return (
            <li
              className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-3 p-4 sm:p-5 md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center"
              key={row.id}
            >
              <span
                aria-hidden="true"
                className="grid h-11 w-11 place-items-center rounded-xl bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                <RoleIcon className="h-5 w-5" />
              </span>

              <div className="min-w-0">
                <Link className={titleClass} href={row.href}>
                  {row.taskTitle}
                </Link>
                <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {row.role === "poster"
                    ? `You posted · Tasker: ${row.tasker}`
                    : "You're the Tasker"}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <WorkProgress status={row.taskStatus} />
                  <StatusChip tone={taskStatusTone(row.taskStatus)}>
                    {workStatusLabel(row.taskStatus)}
                  </StatusChip>
                </div>
              </div>

              <div className="col-span-2 flex items-center justify-between gap-3 md:col-span-1 md:flex-col md:items-end">
                <div className="md:text-right">
                  <p className="text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {money.amount}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {money.label}
                  </p>
                </div>
                <Button asChild size="sm" variant="outline">
                  <Link href={row.href}>Open</Link>
                </Button>
              </div>
            </li>
          );
        })}
      </WorkList>
    </WorkSection>
  );
}
