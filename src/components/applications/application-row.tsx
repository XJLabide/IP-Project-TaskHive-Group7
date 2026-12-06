"use client";

import Link from "next/link";
import {
  BadgeCheck,
  Clock3,
  RotateCcw,
  Undo2,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatChatTime } from "@/lib/chat/demo";
import {
  applicationKindLabel,
  applicationStatusClass,
  applicationStatusLabel,
  displayApplicationStatus,
  isClosedApplicationStatus,
} from "@/lib/applications/ui";
import type { ApplicationStatus } from "@/lib/applications/rules";
import { formatMoney } from "@/lib/dashboard/ui";
import { taskStatusLabel } from "@/lib/tasks/ui";
import { cn } from "@/lib/utils";
import type { MyApplicationRow } from "./use-my-applications";

const statusIcons: Record<ApplicationStatus, LucideIcon> = {
  submitted: Clock3,
  accepted: BadgeCheck,
  rejected: XCircle,
  withdrawn: Undo2,
  invalidated: RotateCcw,
};

const statusIconTone: Record<ApplicationStatus, string> = {
  submitted: "bg-[#FFC800]/20 text-[#9A6500] dark:bg-[#FFC800]/15 dark:text-[#FFD50D]",
  accepted: "bg-[#75D333]/15 text-[#2f6b12] dark:bg-[#75D333]/10 dark:text-[#75D333]",
  rejected: "bg-[#F04452]/10 text-[#a01a26] dark:bg-[#F04452]/10 dark:text-[#F04452]",
  withdrawn: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
  invalidated: "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
};

const titleClass =
  "font-semibold text-zinc-950 decoration-transparent underline-offset-4 hover:text-[#D19300] hover:underline hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-50 dark:hover:text-[#FFD50D]";

/** What the current state means for this Tasker, in one short line. */
function statusHint(
  application: MyApplicationRow,
  status: ApplicationStatus,
): string {
  if (status === "accepted") {
    return application.taskStatus && application.taskStatus !== "open"
      ? `You were selected. This task is ${taskStatusLabel(application.taskStatus).toLowerCase()}.`
      : "You were selected. Open the task for the next step.";
  }
  if (status === "rejected") {
    return "The Poster chose another Tasker.";
  }
  if (status === "withdrawn") {
    return "You withdrew this application.";
  }
  if (status === "invalidated") {
    return "The task changed, so this application was reset.";
  }
  if (application.taskStatus === "cancelled") {
    return "The Poster cancelled this task.";
  }
  if (!application.withdrawable) {
    return application.blockedReason ?? "This task is no longer open for hiring.";
  }
  return "Waiting for the Poster to decide.";
}

function metaLine(application: MyApplicationRow): string {
  const parts = [applicationKindLabel(application.kind)];

  parts.push(
    `sent ${application.createdAt ? formatChatTime(application.createdAt) : "just now"}`,
  );

  if (application.estimatedTime) parts.push(application.estimatedTime);

  if (application.taskStatus && application.taskStatus !== "open") {
    parts.push(`task ${taskStatusLabel(application.taskStatus).toLowerCase()}`);
  }

  return parts.join(" · ");
}

export function ApplicationRow({
  application,
  onWithdraw,
}: {
  application: MyApplicationRow;
  onWithdraw: (application: MyApplicationRow) => void;
}) {
  const status = displayApplicationStatus(application.status, application.taskStatus);
  const StatusIcon = statusIcons[status];
  const closed = isClosedApplicationStatus(status);
  const canWithdraw = status === "submitted" && application.withdrawable;

  return (
    <li
      className={cn(
        "grid gap-4 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_auto] md:items-start",
        closed && "bg-zinc-50/70 dark:bg-zinc-950/40",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          <span
            aria-hidden="true"
            className={cn(
              "grid h-8 w-8 shrink-0 place-items-center rounded-lg",
              statusIconTone[status],
            )}
          >
            <StatusIcon className="h-4 w-4" />
          </span>
          <Link className={titleClass} href={`/tasks/${application.taskId}`}>
            {application.taskTitle}
          </Link>
          <Badge className={applicationStatusClass(status)}>
            {applicationStatusLabel(status)}
          </Badge>
        </div>

        <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
          {metaLine(application)}
        </p>

        {application.message ? (
          <p
            className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-600 dark:text-zinc-300"
            title={application.message}
          >
            {application.message}
          </p>
        ) : null}

        <p
          className={cn(
            "mt-2 text-xs font-medium",
            status === "accepted"
              ? "text-[#2f6b12] dark:text-[#75D333]"
              : "text-zinc-500 dark:text-zinc-400",
          )}
        >
          {statusHint(application, status)}
        </p>
      </div>

      <div
        className={cn(
          "flex items-end gap-3 md:flex-col md:items-end md:gap-2",
          application.amountCents !== null ? "justify-between" : "justify-end",
        )}
      >
        {application.amountCents !== null ? (
          <div className="md:text-right">
            <p className="text-base font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
              {formatMoney(application.amountCents)}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {application.kind === "bid" ? "Your bid" : "Listed price"}
            </p>
          </div>
        ) : null}

        <div className="flex shrink-0 gap-2">
          {canWithdraw ? (
            <Button
              onClick={() => onWithdraw(application)}
              size="sm"
              type="button"
              variant="outline"
            >
              Withdraw
            </Button>
          ) : null}
          <Button asChild size="sm" variant="ghost">
            <Link href={`/tasks/${application.taskId}`}>Open task</Link>
          </Button>
        </div>
      </div>
    </li>
  );
}
