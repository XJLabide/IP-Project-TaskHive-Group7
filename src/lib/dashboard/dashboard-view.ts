import type { UiTaskStatus } from "@/lib/tasks/types";
import type {
  DashboardAction,
  DashboardActivity,
  DashboardApplication,
  DashboardAssignment,
  DashboardTask,
} from "./data";
import { formatMoney, taskStatusTone, type StatusTone } from "./ui";
import { taskAction, taskGroup, workStatusLabel } from "./work";

export type DashboardRoleView = "all" | "poster" | "worker";

export type WorkRowAction = {
  label: string;
  href: string;
  primary: boolean;
};

/** One task the viewer is involved in, as Poster or as Tasker. */
export type WorkRow = {
  taskId: string;
  title: string;
  href: string;
  category: string | null;
  status: UiTaskStatus;
  statusLabel: string;
  tone: StatusTone;
  offers: number;
  amountCents: number | null;
  amountLabel: string;
  role: "poster" | "tasker";
  action: WorkRowAction;
  /** True when a payment hold on this task needs the Poster. */
  paymentDue: boolean;
};

function taskerAction(row: DashboardAssignment): WorkRowAction {
  if (row.taskStatus === "awaiting_confirmation") {
    return { label: "View submission", href: row.href, primary: true };
  }
  if (row.taskStatus === "completed") {
    return { label: "View payout", href: row.href, primary: false };
  }
  return { label: "Open task", href: row.href, primary: false };
}

function actionRow(action: DashboardAction): WorkRow {
  return {
    taskId: action.taskId,
    title: action.taskTitle,
    href: action.href,
    category: null,
    status: "pending_payment",
    statusLabel: action.label,
    tone: action.tone,
    offers: 0,
    amountCents: null,
    amountLabel: "",
    role: "poster",
    action: { label: action.label, href: action.href, primary: true },
    paymentDue: true,
  };
}

function urgency(row: WorkRow): number {
  if (row.paymentDue) return 0;
  if (row.offers > 0) return 1;
  const group = taskGroup(row.status);
  if (group === "active") return 2;
  if (group === "open") return 3;
  if (group === "drafts") return 4;
  return 5;
}

/**
 * Collapses posted tasks, active assignments, and payment actions into one row
 * per task. A task can otherwise surface three times: as a task, as an
 * assignment, and as the payment action attached to it.
 */
export function mergeWorkRows(input: {
  tasks: readonly DashboardTask[];
  assignments: readonly DashboardAssignment[];
  actions: readonly DashboardAction[];
}): WorkRow[] {
  const actionByTask = new Map(input.actions.map((action) => [action.taskId, action]));
  const seen = new Set<string>();
  const rows: WorkRow[] = [];

  for (const task of input.tasks) {
    const action = actionByTask.get(task.id);
    const next = taskAction(task, action);
    seen.add(task.id);
    rows.push({
      taskId: task.id,
      title: task.title,
      href: task.href,
      category: task.category,
      status: task.status,
      statusLabel: workStatusLabel(task.status),
      tone: taskStatusTone(task.status),
      offers: task.awaitingReview,
      amountCents: task.budgetCents > 0 ? task.budgetCents : null,
      amountLabel: "Task price",
      role: "poster",
      action: next,
      paymentDue: Boolean(action),
    });
  }

  for (const assignment of input.assignments) {
    if (seen.has(assignment.taskId)) continue;
    seen.add(assignment.taskId);
    rows.push({
      taskId: assignment.taskId,
      title: assignment.taskTitle,
      href: assignment.href,
      category: null,
      status: assignment.taskStatus,
      statusLabel: workStatusLabel(assignment.taskStatus),
      tone: taskStatusTone(assignment.taskStatus),
      offers: 0,
      amountCents: assignment.payoutCents,
      amountLabel: "Your payout",
      role: "tasker",
      action: taskerAction(assignment),
      paymentDue: false,
    });
  }

  // Defensive: an action whose task is absent from the projection still needs a row.
  for (const action of input.actions) {
    if (seen.has(action.taskId)) continue;
    seen.add(action.taskId);
    rows.push(actionRow(action));
  }

  // Stable sort keeps the projection's own order inside each urgency band.
  return rows.sort((a, b) => urgency(a) - urgency(b));
}

export function roleWorkRows(
  rows: readonly WorkRow[],
  role: DashboardRoleView,
): WorkRow[] {
  if (role === "all") return [...rows];
  const target = role === "poster" ? "poster" : "tasker";
  return rows.filter((row) => row.role === target);
}

export type NeedsReview = {
  label: string;
  count: number;
  detail: string;
  href: string;
};

export type MoneyStat = {
  label: string;
  value: string;
  detail: string;
  href: string;
  emphasis: boolean;
};

export type ViewerStats = {
  activeWork: number;
  activeDetail: string;
  offersAwaiting: number;
  applicationsWaiting: number;
  paymentsAttention: number;
  paymentsDue: number;
  posterEscrowCents: number;
  posterAssignments: number;
  expectedPayoutCents: number;
  taskerAssignments: number;
  needsReview: NeedsReview;
  money: MoneyStat;
};

function sum<T>(items: readonly T[], value: (item: T) => number): number {
  return items.reduce((total, item) => total + value(item), 0);
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Role-aware headline numbers. Every count is computed once, from merged rows. */
export function viewerStats(input: {
  tasks: readonly DashboardTask[];
  assignments: readonly DashboardAssignment[];
  actions: readonly DashboardAction[];
  awaitingReview: readonly DashboardApplication[];
  activity: readonly DashboardActivity[];
}): ViewerStats {
  const rows = mergeWorkRows(input);
  const activeWork = rows.filter((row) => {
    const group = taskGroup(row.status);
    return group === "open" || group === "active";
  }).length;

  const offersAwaiting = input.awaitingReview.length;
  const applicationsWaiting = input.activity.filter(
    (item) => item.kind === "application_submitted" && item.role === "tasker",
  ).length;

  const posterAssignments = input.assignments.filter((item) => item.role === "poster");
  const taskerAssignments = input.assignments.filter((item) => item.role === "tasker");
  const posterEscrowCents = sum(
    posterAssignments.filter((item) => item.paidAt !== null),
    (item) => item.amountCents,
  );
  const expectedPayoutCents = sum(taskerAssignments, (item) => item.payoutCents);
  const paymentsAttention = input.actions.length;
  const paymentsDue = input.actions.filter((action) => action.kind !== "hold_expired").length;

  let needsReview: NeedsReview;
  if (offersAwaiting > 0) {
    needsReview = {
      label: "Offers awaiting you",
      count: offersAwaiting,
      detail:
        applicationsWaiting > 0
          ? `${plural(offersAwaiting, "offer")} to review · ${applicationsWaiting} you sent`
          : `${plural(offersAwaiting, "offer")} to review`,
      href: "#attention",
    };
  } else if (applicationsWaiting > 0) {
    needsReview = {
      label: "Applications waiting",
      count: applicationsWaiting,
      detail: "Offers you sent to Posters",
      href: "#your-work",
    };
  } else {
    needsReview = {
      label: "Offers awaiting you",
      count: 0,
      detail: "Nothing to review",
      href: "#your-work",
    };
  }

  let money: MoneyStat;
  if (paymentsAttention > 0) {
    money = {
      label: "Payments due",
      value: String(paymentsAttention),
      detail: paymentsDue > 0 ? "Complete payment to activate" : "Review the expired holds",
      href: "#attention",
      emphasis: true,
    };
  } else if (posterEscrowCents > 0) {
    money = {
      label: "In escrow",
      value: formatMoney(posterEscrowCents),
      detail: `${plural(posterAssignments.length, "active assignment")} paid`,
      href: "/checkout",
      emphasis: false,
    };
  } else if (expectedPayoutCents > 0) {
    money = {
      label: "Expected payout",
      value: formatMoney(expectedPayoutCents),
      detail: plural(taskerAssignments.length, "active assignment"),
      href: "/checkout",
      emphasis: false,
    };
  } else {
    money = {
      label: "Money in flight",
      value: formatMoney(0),
      detail: "No active payments",
      href: "/checkout",
      emphasis: false,
    };
  }

  return {
    activeWork,
    activeDetail: "Posted tasks and assigned work",
    offersAwaiting,
    applicationsWaiting,
    paymentsAttention,
    paymentsDue,
    posterEscrowCents,
    posterAssignments: posterAssignments.length,
    expectedPayoutCents,
    taskerAssignments: taskerAssignments.length,
    needsReview,
    money,
  };
}

/** The one-line summary under the greeting. */
export function statusLine(stats: ViewerStats): string {
  const parts: string[] = [];

  if (stats.activeWork > 0) {
    parts.push(`${plural(stats.activeWork, "task")} in flight`);
  }
  if (stats.needsReview.count > 0) {
    parts.push(
      stats.offersAwaiting > 0
        ? `${plural(stats.needsReview.count, "offer")} awaiting you`
        : `${plural(stats.needsReview.count, "application")} waiting`,
    );
  }
  if (stats.paymentsAttention > 0) {
    parts.push(plural(stats.paymentsAttention, "payment") + " due");
  }
  if (
    stats.expectedPayoutCents > 0 &&
    stats.posterEscrowCents === 0 &&
    stats.paymentsAttention === 0
  ) {
    parts.push(`${formatMoney(stats.expectedPayoutCents)} expected`);
  }

  return parts.length > 0 ? parts.join(" · ") : "Everything is up to date.";
}
