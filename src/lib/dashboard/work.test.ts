import { describe, expect, it } from "vitest";
import {
  activityLabel,
  assignmentMoney,
  attentionEntries,
  filterTasks,
  groupOffersByTask,
  summaryParts,
  taskAction,
  taskFilters,
  taskGroup,
  workPhase,
  type TaskFilterId,
} from "./work";
import type {
  DashboardAction,
  DashboardActivity,
  DashboardApplication,
  DashboardAssignment,
  DashboardTask,
} from "./data";

const task = (overrides: Partial<DashboardTask> = {}): DashboardTask => ({
  id: "task_1",
  title: "Pick up groceries",
  status: "open",
  category: "Errands",
  budgetCents: 45000,
  awaitingReview: 0,
  assignmentStatus: null,
  href: "/tasks/task_1",
  ...overrides,
});

const offer = (overrides: Partial<DashboardApplication> = {}): DashboardApplication => ({
  id: "app_1",
  taskId: "task_1",
  taskTitle: "Pick up groceries",
  tasker: "Juan Dela Cruz",
  amountCents: 45000,
  createdAt: "2026-12-05T09:00:00.000Z",
  href: "/tasks/task_1",
  ...overrides,
});

const action = (overrides: Partial<DashboardAction> = {}): DashboardAction => ({
  id: "action_1",
  kind: "complete_payment",
  taskId: "task_1",
  taskTitle: "Pick up groceries",
  label: "Complete payment",
  href: "/checkout?taskId=task_1",
  dueAt: "2026-12-06T13:00:00.000Z",
  tone: "pending",
  ...overrides,
});

describe("groupOffersByTask", () => {
  it("collapses offers per task and keeps the newest one on top", () => {
    const groups = groupOffersByTask([
      offer({ id: "a", createdAt: "2026-12-05T08:00:00.000Z", tasker: "Older" }),
      offer({ id: "b", createdAt: "2026-12-05T10:00:00.000Z", tasker: "Newest" }),
      offer({
        id: "c",
        taskId: "task_2",
        taskTitle: "Clean room",
        createdAt: "2026-12-05T11:00:00.000Z",
        tasker: "Other task",
      }),
    ]);

    expect(groups).toHaveLength(2);
    expect(groups[0]).toMatchObject({
      taskId: "task_2",
      count: 1,
      latestTasker: "Other task",
    });
    expect(groups[1]).toMatchObject({
      taskId: "task_1",
      count: 2,
      latestTasker: "Newest",
    });
  });

  it("returns nothing for an empty list", () => {
    expect(groupOffersByTask([])).toEqual([]);
  });
});

describe("attentionEntries", () => {
  const now = new Date("2026-12-06T14:00:00.000Z");

  it("puts ended holds first, then running holds, then offers", () => {
    const entries = attentionEntries({
      now,
      offers: [offer()],
      actions: [
        action({ id: "running", dueAt: "2026-12-07T13:00:00.000Z" }),
        action({ id: "ended", kind: "hold_expired", dueAt: "2026-12-06T01:00:00.000Z", tone: "negative" }),
        action({ id: "soon", taskId: "task_2", taskTitle: "Water plants", dueAt: "2026-12-06T20:00:00.000Z" }),
      ],
    });

    expect(entries.map((entry) => entry.kind)).toEqual([
      "payment",
      "payment",
      "payment",
      "offers",
    ]);
    expect(entries[0].id).toBe("payment:ended");
    expect(entries[1].id).toBe("payment:soon");
  });

  it("writes the deadline, the action label, and the grouped offer count", () => {
    const [payment, offers] = attentionEntries({
      now,
      actions: [action({ dueAt: "2026-12-06T20:00:00.000Z" })],
      offers: [
        offer(),
        offer({
          id: "app_2",
          tasker: "Maria Lopez",
          createdAt: "2026-12-05T10:00:00.000Z",
        }),
      ],
    });

    expect(payment.meta).toContain("Ends");
    expect(payment.actionLabel).toBe("Pay now");

    expect(offers.meta).toBe("2 offers · Latest from Maria Lopez");
    expect(offers.actionLabel).toBe("Review offers");
  });

  it("uses the retry label and a fallback for missing deadlines", () => {
    const [entry] = attentionEntries({
      now,
      offers: [],
      actions: [action({ kind: "retry_payment", dueAt: null })],
    });

    expect(entry.actionLabel).toBe("Retry payment");
    expect(entry.meta).toBe("Payment");
  });
});

describe("task actions and filters", () => {
  it("shows a payment action before an offer review", () => {
    expect(
      taskAction(task({ awaitingReview: 2 }), action()),
    ).toEqual({
      label: "Pay now",
      href: "/checkout?taskId=task_1",
      primary: true,
    });

    expect(taskAction(task({ awaitingReview: 2 }), undefined)).toEqual({
      label: "Review offers",
      href: "/tasks/task_1",
      primary: false,
    });

    expect(taskAction(task(), undefined).label).toBe("Open");
  });

  it("maps every lifecycle status to one filter group", () => {
    const expected: Record<DashboardTask["status"], TaskFilterId> = {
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

    for (const [status, group] of Object.entries(expected)) {
      expect(taskGroup(status as DashboardTask["status"])).toBe(group);
    }
  });

  it("lists only filters that have tasks", () => {
    const filters = taskFilters([
      task({ id: "a", status: "open" }),
      task({ id: "b", status: "draft" }),
      task({ id: "c", status: "completed" }),
    ]);

    expect(filters.map((filter) => filter.id)).toEqual([
      "all",
      "open",
      "drafts",
      "closed",
    ]);
    expect(filters[0].count).toBe(3);
    expect(filterTasks(
      [task({ id: "a", status: "open" }), task({ id: "b", status: "draft" })],
      "open",
    )).toHaveLength(1);
  });

  it("tracks the five phases and leaves closed states off the track", () => {
    expect(workPhase("pending_payment")).toBe(1);
    expect(workPhase("in_progress")).toBe(2);
    expect(workPhase("completed")).toBe(4);
    expect(workPhase("cancelled")).toBeNull();
    expect(workPhase("disputed")).toBeNull();
  });
});

describe("work labels", () => {
  it("names activity without a sentence", () => {
    expect(activityLabel({ kind: "application_submitted", role: "poster" })).toBe("New offer");
    expect(activityLabel({ kind: "application_submitted", role: "tasker" })).toBe("Offer sent");
    expect(activityLabel({ kind: "tasker_selected", role: "tasker" })).toBe("You were selected");
    expect(activityLabel({ kind: "payment_completed", role: "poster" })).toBe("Payment complete");
    expect(activityLabel({ kind: "message", role: "tasker" })).toBe("Message");
  });

  it("shows the poster the task price and the tasker the payout", () => {
    const assignment = (role: DashboardAssignment["role"]): DashboardAssignment => ({
      id: "assignment_1",
      taskId: "task_1",
      taskTitle: "Pick up groceries",
      tasker: "Maria Lopez",
      role,
      amountCents: 90000,
      payoutCents: 85500,
      paidAt: "2026-12-05T09:00:00.000Z",
      taskStatus: "in_progress",
      href: "/tasks/task_1",
    });

    expect(assignmentMoney(assignment("poster"))).toEqual({
      amount: "PHP 900.00",
      label: "Task price",
    });
    expect(assignmentMoney(assignment("tasker"))).toEqual({
      amount: "PHP 855.00",
      label: "Your payout",
    });
  });

  it("summarizes only the counts that exist", () => {
    expect(
      summaryParts({
        taskCount: 0,
        awaitingReview: 0,
        activeAssignments: 0,
        paymentActions: 0,
      }),
    ).toEqual([]);

    expect(
      summaryParts({
        taskCount: 4,
        awaitingReview: 3,
        activeAssignments: 1,
        paymentActions: 1,
      }),
    ).toEqual(["4 tasks", "3 offers", "1 in progress", "1 payment due"]);
  });
});

describe("activity feed compatibility", () => {
  it("keeps the helper input type small", () => {
    const item: Pick<DashboardActivity, "kind" | "role"> = {
      kind: "application_submitted",
      role: "poster",
    };
    expect(activityLabel(item)).toBe("New offer");
  });
});
