import type { UiTaskStatus } from "@/lib/tasks/types";
import { taskStatusLabel } from "@/lib/tasks/ui";
import type {
  DashboardAction,
  DashboardActivity,
  DashboardApplication,
  DashboardAssignment,
  DashboardTask,
} from "./data";
import { formatHoldDue, formatMoney } from "./ui";

/** Offers on one task, collapsed into a single review row. */
export type OfferGroup = {
  taskId: string;
  taskTitle: string;
  href: string;
  count: number;
  latestTasker: string;
  latestCreatedAt: string;
};

export function groupOffersByTask(
  offers: readonly DashboardApplication[],
): OfferGroup[] {
  const groups = new Map<string, OfferGroup>();

  for (const offer of offers) {
    const existing = groups.get(offer.taskId);
    if (!existing) {
      groups.set(offer.taskId, {
        taskId: offer.taskId,
        taskTitle: offer.taskTitle,
        href: offer.href,
        count: 1,
        latestTasker: offer.tasker,
        latestCreatedAt: offer.createdAt,
      });
      continue;
    }

    existing.count += 1;
    if (offer.createdAt > existing.latestCreatedAt) {
      existing.latestTasker = offer.tasker;
      existing.latestCreatedAt = offer.createdAt;
    }
  }

  return [...groups.values()].sort((a, b) =>
    b.latestCreatedAt.localeCompare(a.latestCreatedAt),
  );
}

/** One row in "Needs your attention": a blocking payment or a task to review. */
export type AttentionEntry = {
  id: string;
  kind: "payment" | "offers";
  taskId: string;
  title: string;
  href: string;
  actionLabel: string;
  meta: string;
  tone: "pending" | "negative";
};

function dueLabel(now: Date, dueAt: string | null): string {
  const due = formatHoldDue(dueAt, now);
  return due ? `Payment · ${due}` : "Payment";
}

export function paymentActionLabel(kind: DashboardAction["kind"]): string {
  if (kind === "complete_payment") return "Pay now";
  if (kind === "retry_payment") return "Retry payment";
  return "Review task";
}

/**
 * Everything that waits on the viewer, most time-sensitive first: ended holds,
 * running holds, then grouped offers.
 */
export function attentionEntries(input: {
  actions: readonly DashboardAction[];
  offers: readonly DashboardApplication[];
  now: Date;
}): AttentionEntry[] {
  const payments = [...input.actions]
    .sort((a, b) => {
      const aExpired = a.kind === "hold_expired";
      const bExpired = b.kind === "hold_expired";
      if (aExpired !== bExpired) return aExpired ? -1 : 1;
      return (a.dueAt ?? "").localeCompare(b.dueAt ?? "");
    })
    .map<AttentionEntry>((action) => ({
      id: `payment:${action.id}`,
      kind: "payment",
      taskId: action.taskId,
      title: action.taskTitle,
      href: action.href,
      actionLabel: paymentActionLabel(action.kind),
      meta: dueLabel(input.now, action.dueAt),
      tone: action.tone,
    }));

  const offers = groupOffersByTask(input.offers).map<AttentionEntry>((group) => ({
    id: `offers:${group.taskId}`,
    kind: "offers",
    taskId: group.taskId,
    title: group.taskTitle,
    href: group.href,
    actionLabel: "Review offers",
    meta: `${group.count} ${group.count === 1 ? "offer" : "offers"} · Latest from ${group.latestTasker}`,
    tone: "pending",
  }));

  return [...payments, ...offers];
}

export type TaskAction = {
  label: string;
  href: string;
  primary: boolean;
};

/** The one thing the viewer can do next with a posted task. */
export function taskAction(
  task: DashboardTask,
  action: DashboardAction | undefined,
): TaskAction {
  if (action) {
    return {
      label: paymentActionLabel(action.kind),
      href: action.href,
      primary: true,
    };
  }

  if (task.status === "open" && task.awaitingReview > 0) {
    return { label: "Review offers", href: task.href, primary: false };
  }

  return { label: "Open", href: task.href, primary: false };
}

export type TaskFilterId = "all" | "open" | "active" | "drafts" | "closed";
export type TaskFilter = { id: TaskFilterId; label: string; count: number };

type TaskGroup = Exclude<TaskFilterId, "all">;

const groupByStatus: Record<UiTaskStatus, TaskGroup> = {
  draft: "drafts",
  open: "open",
  pending_approval: "open",
  pending_payment: "active",
  assigned: "active",
  in_progress: "active",
  awaiting_confirmation: "active",
  completed: "closed",
  cancelled: "closed",
  disputed: "closed",
  cancellation_review: "closed",
};

const filterLabels: Record<TaskGroup, string> = {
  open: "Open",
  active: "In progress",
  drafts: "Drafts",
  closed: "Closed",
};

export function taskGroup(status: UiTaskStatus): TaskGroup {
  return groupByStatus[status];
}

/** Filters with real counts; empty groups are left out to keep the row quiet. */
export function taskFilters(tasks: readonly DashboardTask[]): TaskFilter[] {
  const counts = new Map<TaskGroup, number>();
  for (const task of tasks) {
    const group = taskGroup(task.status);
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }

  const filters: TaskFilter[] = [{ id: "all", label: "All", count: tasks.length }];
  for (const id of ["open", "active", "drafts", "closed"] as const) {
    const count = counts.get(id) ?? 0;
    if (count > 0) filters.push({ id, label: filterLabels[id], count });
  }

  return filters;
}

export function filterTasks(
  tasks: readonly DashboardTask[],
  filter: TaskFilterId,
): DashboardTask[] {
  if (filter === "all") return [...tasks];
  return tasks.filter((task) => taskGroup(task.status) === filter);
}

/** Five-step phase index shared with the task page, or null off the track. */
const phaseByStatus: Partial<Record<UiTaskStatus, number>> = {
  open: 0,
  pending_approval: 0,
  pending_payment: 1,
  assigned: 2,
  in_progress: 2,
  awaiting_confirmation: 3,
  completed: 4,
};

export function workPhase(status: UiTaskStatus): number | null {
  return phaseByStatus[status] ?? null;
}

/** Short labels for the recent activity rail, without the long sentence. */
export function activityLabel(
  item: Pick<DashboardActivity, "kind" | "role">,
): string {
  if (item.kind === "application_submitted") {
    return item.role === "poster" ? "New offer" : "Offer sent";
  }
  if (item.kind === "tasker_selected") {
    return item.role === "poster" ? "Tasker selected" : "You were selected";
  }
  if (item.kind === "payment_completed") return "Payment complete";
  return "Message";
}

/** A one-line summary of the viewer's work for the page header. */
export function summaryParts(input: {
  taskCount: number;
  awaitingReview: number;
  activeAssignments: number;
  paymentActions: number;
}): string[] {
  const parts: string[] = [];
  if (input.taskCount > 0) {
    parts.push(`${input.taskCount} ${input.taskCount === 1 ? "task" : "tasks"}`);
  }
  if (input.awaitingReview > 0) {
    parts.push(
      `${input.awaitingReview} ${input.awaitingReview === 1 ? "offer" : "offers"}`,
    );
  }
  if (input.activeAssignments > 0) {
    parts.push(`${input.activeAssignments} in progress`);
  }
  if (input.paymentActions > 0) {
    parts.push(
      `${input.paymentActions} payment${input.paymentActions === 1 ? "" : "s"} due`,
    );
  }
  return parts;
}

/** The amount and its label for an assignment row, by the viewer's role. */
export function assignmentMoney(row: DashboardAssignment): {
  amount: string;
  label: string;
} {
  return row.role === "poster"
    ? { amount: formatMoney(row.amountCents), label: "Task price" }
    : { amount: formatMoney(row.payoutCents), label: "Your payout" };
}

/** The task's status label, kept here so rows do not import the lib twice. */
export function workStatusLabel(status: UiTaskStatus): string {
  return taskStatusLabel(status);
}
