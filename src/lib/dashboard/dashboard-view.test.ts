import { describe, expect, it } from "vitest";
import type {
  DashboardAction,
  DashboardActivity,
  DashboardApplication,
  DashboardAssignment,
  DashboardTask,
} from "./data";
import {
  mergeWorkRows,
  roleWorkRows,
  statusLine,
  viewerStats,
} from "./dashboard-view";

function task(overrides: Partial<DashboardTask> = {}): DashboardTask {
  return {
    id: "task_1",
    title: "Fix the shelves",
    status: "open",
    category: "Repairs",
    budgetCents: 45000,
    awaitingReview: 0,
    assignmentStatus: null,
    href: "/tasks/task_1",
    ...overrides,
  };
}

function assignment(overrides: Partial<DashboardAssignment> = {}): DashboardAssignment {
  return {
    id: "assignment_1",
    taskId: "task_1",
    taskTitle: "Fix the shelves",
    tasker: "Ana Reyes",
    role: "tasker",
    amountCents: 45000,
    payoutCents: 42750,
    paidAt: "2026-12-01T00:00:00.000Z",
    taskStatus: "in_progress",
    href: "/tasks/task_1",
    ...overrides,
  };
}

function action(overrides: Partial<DashboardAction> = {}): DashboardAction {
  return {
    id: "action_1",
    kind: "complete_payment",
    taskId: "task_1",
    taskTitle: "Fix the shelves",
    label: "Complete payment",
    href: "/checkout?taskId=task_1",
    dueAt: "2026-12-06T14:00:00.000Z",
    tone: "pending",
    ...overrides,
  };
}

function application(overrides: Partial<DashboardApplication> = {}): DashboardApplication {
  return {
    id: "application_1",
    taskId: "task_1",
    taskTitle: "Fix the shelves",
    tasker: "Ana Reyes",
    amountCents: 45000,
    createdAt: "2026-12-05T00:00:00.000Z",
    href: "/tasks/task_1",
    ...overrides,
  };
}

function activity(overrides: Partial<DashboardActivity> = {}): DashboardActivity {
  return {
    id: "activity_1",
    kind: "application_submitted",
    taskId: "task_1",
    taskTitle: "Fix the shelves",
    description: "You applied to Fix the shelves.",
    createdAt: "2026-12-05T00:00:00.000Z",
    href: "/tasks/task_1",
    role: "tasker",
    ...overrides,
  };
}

describe("mergeWorkRows", () => {
  it("keeps one row when a task is both posted and assigned", () => {
    const rows = mergeWorkRows({
      tasks: [task({ awaitingReview: 2 })],
      assignments: [assignment()],
      actions: [action()],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      taskId: "task_1",
      role: "poster",
      offers: 2,
      paymentDue: true,
      amountCents: 45000,
    });
    expect(rows[0].action.label).toBe("Pay now");
  });

  it("adds assignment-only tasks as Tasker rows with the payout", () => {
    const rows = mergeWorkRows({
      tasks: [],
      assignments: [assignment({ taskId: "task_2", payoutCents: 25000 })],
      actions: [],
    });

    expect(rows).toEqual([
      expect.objectContaining({
        taskId: "task_2",
        role: "tasker",
        amountCents: 25000,
        amountLabel: "Your payout",
      }),
    ]);
  });

  it("orders payment holds first, then offers, active work, and open tasks", () => {
    const rows = mergeWorkRows({
      tasks: [
        task({ id: "open", status: "open" }),
        task({ id: "active", status: "in_progress" }),
        task({ id: "offers", status: "open", awaitingReview: 3 }),
        task({ id: "pay", status: "pending_payment" }),
      ],
      assignments: [],
      actions: [action({ taskId: "pay" })],
    });

    expect(rows.map((row) => row.taskId)).toEqual([
      "pay",
      "offers",
      "active",
      "open",
    ]);
  });

  it("filters by role without changing the underlying rows", () => {
    const rows = mergeWorkRows({
      tasks: [task()],
      assignments: [assignment({ taskId: "task_2" })],
      actions: [],
    });

    expect(rows).toHaveLength(2);
    expect(roleWorkRows(rows, "poster").map((row) => row.taskId)).toEqual(["task_1"]);
    expect(roleWorkRows(rows, "worker").map((row) => row.taskId)).toEqual(["task_2"]);
    expect(roleWorkRows(rows, "all")).toHaveLength(2);
  });
});

describe("viewerStats", () => {
  it("counts active work once per task instead of once per role", () => {
    const stats = viewerStats({
      tasks: [],
      assignments: [assignment({ taskStatus: "in_progress" })],
      actions: [],
      awaitingReview: [],
      activity: [],
    });

    expect(stats.activeWork).toBe(1);
    expect(stats.taskerAssignments).toBe(1);
    expect(stats.expectedPayoutCents).toBe(42750);
  });

  it("labels the review stat for the side that needs to act", () => {
    const poster = viewerStats({
      tasks: [task()],
      assignments: [],
      actions: [],
      awaitingReview: [application(), application({ id: "application_2" })],
      activity: [activity({ role: "poster" })],
    });
    expect(poster.needsReview).toMatchObject({
      label: "Offers awaiting you",
      count: 2,
    });

    const tasker = viewerStats({
      tasks: [],
      assignments: [],
      actions: [],
      awaitingReview: [],
      activity: [activity({ role: "tasker" })],
    });
    expect(tasker.needsReview).toMatchObject({
      label: "Applications waiting",
      count: 1,
    });
  });

  it("prefers payments due, then escrow, then expected payout", () => {
    const due = viewerStats({
      tasks: [task()],
      assignments: [],
      actions: [action()],
      awaitingReview: [],
      activity: [],
    });
    expect(due.money).toMatchObject({ label: "Payments due", value: "1", emphasis: true });

    const escrow = viewerStats({
      tasks: [task()],
      assignments: [assignment({ role: "poster" })],
      actions: [],
      awaitingReview: [],
      activity: [],
    });
    expect(escrow.money).toMatchObject({ label: "In escrow", value: "PHP 450.00" });
    expect(escrow.posterEscrowCents).toBe(45000);

    const payout = viewerStats({
      tasks: [],
      assignments: [assignment({ role: "tasker" })],
      actions: [],
      awaitingReview: [],
      activity: [],
    });
    expect(payout.money).toMatchObject({ label: "Expected payout", value: "PHP 427.50" });

    const empty = viewerStats({
      tasks: [],
      assignments: [],
      actions: [],
      awaitingReview: [],
      activity: [],
    });
    expect(empty.money).toMatchObject({ label: "Money in flight", value: "PHP 0.00" });
  });

  it("ignores unpaid poster assignments when computing escrow", () => {
    const stats = viewerStats({
      tasks: [task()],
      assignments: [assignment({ role: "poster", paidAt: null })],
      actions: [],
      awaitingReview: [],
      activity: [],
    });

    expect(stats.posterEscrowCents).toBe(0);
    expect(stats.money.label).toBe("Money in flight");
  });

  it("summarizes the dashboard in one line", () => {
    const stats = viewerStats({
      tasks: [task({ awaitingReview: 2 })],
      assignments: [assignment({ taskId: "task_2" })],
      actions: [action()],
      awaitingReview: [application()],
      activity: [],
    });

    expect(statusLine(stats)).toBe(
      "2 tasks in flight · 1 offer awaiting you · 1 payment due",
    );
  });

  it("falls back to an up-to-date line when nothing is pending", () => {
    const stats = viewerStats({
      tasks: [],
      assignments: [],
      actions: [],
      awaitingReview: [],
      activity: [],
    });

    expect(statusLine(stats)).toBe("Everything is up to date.");
  });
});
