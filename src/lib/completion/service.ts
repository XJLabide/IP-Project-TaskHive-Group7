import { prisma } from "@/lib/prisma";
import { notifyAdmins, notifyUser } from "@/lib/notifications";
import { isUniqueViolation } from "@/lib/db/errors";
import { reviewDueAt } from "@/lib/support/rules";
import { toDomainFulfillment, toDomainTaskStatus } from "@/lib/tasks/mapping";
import type { TaskLifecycleStatus } from "@/lib/tasks/lifecycle";
import {
  autoReleaseAt,
  canConfirmCompletion,
  canOpenDispute,
  canSubmitCompletion,
  canSubmitReview,
  evidenceError,
  reminderCutoff,
  reviewPublishAt,
  type CompletionRuleCode,
} from "./rules";

export type CompletionFailureCode =
  | CompletionRuleCode
  | "not_found"
  | "evidence_required"
  | "invalid_reason"
  | "payout_missing";

export type CompletionFailure = {
  ok: false;
  code: CompletionFailureCode;
  reason: string;
};

export type SubmitCompletionResult =
  | {
      ok: true;
      taskId: string;
      autoReleaseAt: Date;
      taskStatus: "awaiting_confirmation";
    }
  | CompletionFailure;

export type ConfirmCompletionResult =
  | {
      ok: true;
      taskId: string;
      releasedAt: Date | null;
      alreadyReleased: boolean;
    }
  | CompletionFailure;

export type DisputeResult =
  | { ok: true; disputeId: string; taskId: string }
  | CompletionFailure;

export type ReminderResult = { reminded: number };
export type ReleaseResult = { released: number };
export type PublishReviewsResult = { published: number };

export type SubmitReviewResult =
  | {
      ok: true;
      reviewId: string;
      published: boolean;
      publishAt: Date | null;
    }
  | CompletionFailure;

export type ReviewOverview = {
  averageRating: number | null;
  opportunities: Array<{
    taskId: string;
    taskTitle: string;
    counterpart: string;
    role: "poster" | "tasker";
    publishAt: Date;
    otherSubmitted: boolean;
  }>;
  waiting: Array<{
    taskId: string;
    taskTitle: string;
    counterpart: string;
    role: "poster" | "tasker";
    publishAt: Date | null;
    otherSubmitted: boolean;
  }>;
  received: Array<{
    id: string;
    taskId: string;
    taskTitle: string;
    reviewer: string;
    rating: number;
    comment: string | null;
    publishedAt: Date | null;
  }>;
};

function failure(
  code: CompletionFailureCode,
  reason: string,
): CompletionFailure {
  return { ok: false, code, reason };
}

/** Throwing from Prisma's interactive transaction guarantees every prior write rolls back. */
class CompletionInvariantError extends Error {
  constructor(readonly step: string) {
    super(`Completion transition invariant failed at ${step}.`);
    this.name = "CompletionInvariantError";
  }
}

function requireSingleTransition(count: number, step: string): void {
  if (count !== 1) throw new CompletionInvariantError(step);
}

/**
 * Stores fulfillment evidence and starts the 48-hour confirmation clock.
 * Local work needs a note; remote work needs the deliverable link.
 */
export async function submitCompletion(input: {
  taskerId: string;
  taskId: string;
  note?: string | null;
  evidenceUrl?: string | null;
  now?: Date;
}): Promise<SubmitCompletionResult> {
  const now = input.now ?? new Date();
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: {
      id: true,
      posterId: true,
      title: true,
      status: true,
      fulfillmentMode: true,
      assignment: {
        select: {
          taskerId: true,
          status: true,
          completedAt: true,
        },
      },
    },
  });

  if (!task || !task.assignment) {
    return failure("not_found", "Task or assignment not found.");
  }

  const decision = canSubmitCompletion({
    actorId: input.taskerId,
    taskerId: task.assignment.taskerId,
    taskStatus: toDomainTaskStatus[task.status],
    completedAt: task.assignment.completedAt,
  });

  if (!decision.allowed) return failure(decision.code, decision.reason);

  const note = input.note?.trim() || null;
  const evidenceUrl = input.evidenceUrl?.trim() || null;
  const problem = evidenceError(toDomainFulfillment[task.fulfillmentMode], {
    note,
    url: evidenceUrl,
  });

  if (problem) return failure("evidence_required", problem);

  const releaseAt = autoReleaseAt(now);
  const stored = await prisma.$transaction(async (tx) => {
    const updated = await tx.assignment.updateMany({
      where: { taskId: task.id, status: "ACTIVE", completedAt: null },
      data: {
        completedAt: now,
        completionNote: note,
        completionUrl: evidenceUrl,
        autoReleaseAt: releaseAt,
        reminderSentAt: null,
      },
    });

    if (updated.count === 0) return false;

    await tx.task.updateMany({
      where: { id: task.id, status: { in: ["ASSIGNED", "IN_PROGRESS"] } },
      data: { status: "AWAITING_CONFIRMATION" },
    });

    return true;
  });

  if (!stored) {
    return failure("invalid_state", "This assignment is not ready for completion.");
  }

  await notifyUser({
    userId: task.posterId,
    type: "completion.submitted",
    title: `Completion submitted for “${task.title}”`,
    body: "Review the completion evidence and confirm the work or open a dispute.",
    href: `/tasks/${encodeURIComponent(task.id)}`,
    eventKey: `completion:submitted:${task.id}:${task.posterId}`,
  });

  return {
    ok: true,
    taskId: task.id,
    autoReleaseAt: releaseAt,
    taskStatus: "awaiting_confirmation",
  };
}

/** The Poster releases the payout and completes the task. */
export async function confirmCompletion(input: {
  posterId: string;
  taskId: string;
  now?: Date;
}): Promise<ConfirmCompletionResult> {
  const now = input.now ?? new Date();
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: {
      id: true,
      posterId: true,
      title: true,
      status: true,
      assignment: {
        select: { taskerId: true, completedAt: true, status: true },
      },
      payments: {
        select: { id: true, status: true },
        take: 1,
      },
      disputes: {
        where: { status: "OPEN" },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!task || !task.assignment) {
    return failure("not_found", "Task or assignment not found.");
  }

  const payment = task.payments[0] ?? null;
  const payout = payment
    ? await prisma.payout.findUnique({
        where: { paymentId: payment.id },
        select: { releasedAt: true },
      })
    : null;

  if (!payment) {
    return failure("payout_missing", "This task has no payment to release.");
  }

  if (payment.status === "RELEASED") {
    if (!payout) {
      return failure("payout_missing", "This task has no payout for its released payment.");
    }
    return {
      ok: true,
      taskId: task.id,
      releasedAt: null,
      alreadyReleased: true,
    };
  }

  if (payment.status !== "PAID_PENDING_COMPLETION") {
    return failure("invalid_state", "This payment is not releasable.");
  }

  if (!payout) {
    return failure("payout_missing", "This task has no payout to release.");
  }

  const decision = canConfirmCompletion({
    actorId: input.posterId,
    posterId: task.posterId,
    taskStatus: toDomainTaskStatus[task.status],
    completedAt: task.assignment.completedAt,
    payoutReleasedAt: payout?.releasedAt ?? null,
    openDispute: task.disputes.length > 0,
  });

  if (!decision.allowed) {
    if (decision.code === "already_released") {
      return {
        ok: true,
        taskId: task.id,
        releasedAt: null,
        alreadyReleased: true,
      };
    }
    return failure(decision.code, decision.reason);
  }

  let released: boolean;
  try {
    released = await prisma.$transaction(async (tx) => {
      const paymentUpdate = await tx.payment.updateMany({
        where: { id: payment.id, status: "PAID_PENDING_COMPLETION" },
        data: { status: "RELEASED" },
      });
      requireSingleTransition(paymentUpdate.count, "payment update");

      const taskUpdate = await tx.task.updateMany({
        where: { id: task.id, status: "AWAITING_CONFIRMATION" },
        data: { status: "COMPLETED" },
      });
      requireSingleTransition(taskUpdate.count, "task update");

      const payoutUpdate = await tx.payout.updateMany({
        where: { paymentId: payment.id, releasedAt: null },
        data: { releasedAt: now },
      });
      requireSingleTransition(payoutUpdate.count, "payout update");

      const assignmentUpdate = await tx.assignment.updateMany({
        where: { taskId: task.id, status: "ACTIVE" },
        data: { status: "COMPLETED", confirmedAt: now },
      });
      requireSingleTransition(assignmentUpdate.count, "assignment update");

      return true;
    });
  } catch (error) {
    if (error instanceof CompletionInvariantError) {
      console.warn("[completion] Confirmation transaction rolled back", {
        taskId: task.id,
        paymentId: payment.id,
        invariant: error.step,
      });
      return failure("invalid_state", "The payment, task, payout, or assignment changed before release.");
    }
    throw error;
  }

  if (!released) {
    return failure("invalid_state", "The payment or task state changed before release.");
  }

  await notifyUser({
    userId: task.assignment.taskerId,
    type: "completion.confirmed",
    title: `Payout released for “${task.title}”`,
    body: "The Poster confirmed the work and released the payout.",
    href: `/tasks/${encodeURIComponent(task.id)}`,
    eventKey: `completion:confirmed:${task.id}:${task.assignment.taskerId}`,
  });

  return {
    ok: true,
    taskId: task.id,
    releasedAt: now,
    alreadyReleased: false,
  };
}

/** Either participant can freeze the payout by opening a dispute. */
export async function disputeCompletion(input: {
  actorId: string;
  taskId: string;
  reason: string;
  now?: Date;
}): Promise<DisputeResult> {
  const now = input.now ?? new Date();
  const reason = input.reason.trim();
  if (!reason) return failure("invalid_reason", "Explain the dispute before opening it.");

  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: {
      id: true,
      posterId: true,
      title: true,
      status: true,
      assignment: {
        select: { taskerId: true, completedAt: true, status: true },
      },
      payments: { select: { id: true }, take: 1 },
      disputes: {
        where: { status: "OPEN" },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!task || !task.assignment) {
    return failure("not_found", "Task or assignment not found.");
  }

  const payment = task.payments[0] ?? null;
  const payout = payment
    ? await prisma.payout.findUnique({
        where: { paymentId: payment.id },
        select: { releasedAt: true },
      })
    : null;

  const decision = canOpenDispute({
    actorId: input.actorId,
    posterId: task.posterId,
    taskerId: task.assignment.taskerId,
    taskStatus: toDomainTaskStatus[task.status],
    payoutReleasedAt: payout?.releasedAt ?? null,
    openDispute: task.disputes.length > 0,
  });

  if (!decision.allowed) return failure(decision.code, decision.reason);

  const dispute = await prisma.$transaction(async (tx) => {
    const taskUpdate = await tx.task.updateMany({
      where: { id: task.id, status: "AWAITING_CONFIRMATION" },
      data: { status: "DISPUTED" },
    });

    if (taskUpdate.count === 0) return null;

    const created = await tx.dispute.create({
      data: {
        taskId: task.id,
        openedById: input.actorId,
        reason,
        reviewDueAt: reviewDueAt(now),
        createdAt: now,
      },
      select: { id: true },
    });

    await tx.assignment.updateMany({
      where: { taskId: task.id, status: "ACTIVE" },
      data: { status: "DISPUTED" },
    });

    if (payment) {
      await tx.payment.updateMany({
        where: { id: payment.id, status: { not: "REFUNDED" } },
        data: { status: "DISPUTED" },
      });
    }

    return created;
  });

  if (!dispute) {
    return failure("invalid_state", "This task is no longer awaiting confirmation.");
  }

  const otherParticipant =
    input.actorId === task.posterId
      ? task.assignment.taskerId
      : task.posterId;

  await notifyUser({
    userId: otherParticipant,
    type: "completion.disputed",
    title: `A dispute froze payout for “${task.title}”`,
    body: "Payout is paused while TaskHive support reviews the dispute.",
    href: `/tasks/${encodeURIComponent(task.id)}`,
    eventKey: `completion:disputed:${dispute.id}:${otherParticipant}`,
  });

  await notifyAdmins({
    type: "support.dispute_created",
    title: "A completion dispute needs review",
    body: "A task dispute was opened and payout is paused. Open the update to review it.",
    href: "/admin",
    eventKey: `support.dispute:${dispute.id}`,
  });

  return { ok: true, disputeId: dispute.id, taskId: task.id };
}

/** Sends the single 24-hour Poster reminder and records it. */
export async function sendCompletionReminders(input: {
  now?: Date;
} = {}): Promise<ReminderResult> {
  const now = input.now ?? new Date();
  const cutoff = reminderCutoff(now);

  const due = await prisma.assignment.findMany({
    where: {
      status: "ACTIVE",
      reminderSentAt: null,
      completedAt: { lte: cutoff },
      task: {
        status: "AWAITING_CONFIRMATION",
        disputes: { none: { status: "OPEN" } },
      },
    },
    select: {
      id: true,
      taskId: true,
      taskerId: true,
      task: { select: { posterId: true, title: true } },
    },
  });

  let reminded = 0;
  for (const assignment of due) {
    const marked = await prisma.assignment.updateMany({
      where: { id: assignment.id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });

    if (marked.count === 0) continue;
    reminded += 1;

    try {
      const notification = await notifyUser({
        userId: assignment.task.posterId,
        type: "completion.reminder",
        title: `Confirm completion for “${assignment.task.title}”`,
        body: "Please confirm the work or open a dispute before payout auto-release.",
        eventKey: `completion:reminder:${assignment.id}:${assignment.task.posterId}`,
      });
      if (!notification.persisted || notification.delivery === "not_scheduled") {
        throw new Error("Completion reminder notification was not recorded.");
      }
    } catch {
      // Leave the reminder eligible so the next run can retry the one send.
      await prisma.assignment.updateMany({
        where: { id: assignment.id, reminderSentAt: now },
        data: { reminderSentAt: null },
      });
      reminded -= 1;
    }
  }

  return { reminded };
}

/** Releases undisputed payouts 48 hours after completion was submitted. */
export async function autoReleaseCompletions(input: {
  now?: Date;
} = {}): Promise<ReleaseResult> {
  const now = input.now ?? new Date();

  const due = await prisma.assignment.findMany({
    where: {
      status: "ACTIVE",
      completedAt: { not: null },
      autoReleaseAt: { lte: now },
      task: {
        status: "AWAITING_CONFIRMATION",
        disputes: { none: { status: "OPEN" } },
      },
    },
    select: {
      id: true,
      taskId: true,
      taskerId: true,
      task: {
        select: {
          posterId: true,
          title: true,
          payments: { select: { id: true }, take: 1 },
        },
      },
    },
  });

  let released = 0;
  for (const assignment of due) {
    const payment = assignment.task.payments[0];
    if (!payment) continue;

    let didRelease: boolean;
    try {
      didRelease = await prisma.$transaction(async (tx) => {
        const openDispute = await tx.dispute.findFirst({
          where: { taskId: assignment.taskId, status: "OPEN" },
          select: { id: true },
        });

        if (openDispute) return false;

        const paymentUpdate = await tx.payment.updateMany({
          where: { id: payment.id, status: "PAID_PENDING_COMPLETION" },
          data: { status: "RELEASED" },
        });
        requireSingleTransition(paymentUpdate.count, "payment update");

        const taskUpdate = await tx.task.updateMany({
          where: { id: assignment.taskId, status: "AWAITING_CONFIRMATION" },
          data: { status: "COMPLETED" },
        });
        requireSingleTransition(taskUpdate.count, "task update");

        const payoutUpdate = await tx.payout.updateMany({
          where: { paymentId: payment.id, releasedAt: null },
          data: { releasedAt: now },
        });
        requireSingleTransition(payoutUpdate.count, "payout update");

        const assignmentUpdate = await tx.assignment.updateMany({
          where: { id: assignment.id, status: "ACTIVE" },
          data: { status: "COMPLETED", confirmedAt: now },
        });
        requireSingleTransition(assignmentUpdate.count, "assignment update");

        return true;
      });
    } catch (error) {
      if (error instanceof CompletionInvariantError) {
        console.warn("[completion] Automatic release transaction rolled back", {
          taskId: assignment.taskId,
          assignmentId: assignment.id,
          invariant: error.step,
        });
        continue;
      }
      throw error;
    }

    if (!didRelease) continue;
    released += 1;

    await notifyUser({
      userId: assignment.task.posterId,
      type: "completion.auto_released",
      title: `Payout auto-released for “${assignment.task.title}”`,
      body: "The 48-hour review period ended without a dispute.",
      href: `/tasks/${encodeURIComponent(assignment.taskId)}`,
      eventKey: `completion:auto-released:${assignment.id}:${assignment.task.posterId}`,
    });
    await notifyUser({
      userId: assignment.taskerId,
      type: "completion.auto_released",
      title: `Payout auto-released for “${assignment.task.title}”`,
      body: "The 48-hour review period ended without a dispute.",
      href: `/tasks/${encodeURIComponent(assignment.taskId)}`,
      eventKey: `completion:auto-released:${assignment.id}:${assignment.taskerId}`,
    });
  }

  return { released };
}

/** Stores a blind review and publishes both once each participant has one. */
export async function submitReview(input: {
  reviewerId: string;
  taskId: string;
  rating: number;
  comment?: string | null;
  now?: Date;
}): Promise<SubmitReviewResult> {
  const now = input.now ?? new Date();
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: {
      id: true,
      posterId: true,
      title: true,
      status: true,
      assignment: {
        select: { taskerId: true, completedAt: true, confirmedAt: true },
      },
      reviews: {
        where: { reviewerId: input.reviewerId },
        select: { id: true },
        take: 1,
      },
    },
  });

  if (!task || !task.assignment) {
    return failure("not_found", "Task or assignment not found.");
  }

  const comment = input.comment?.trim() || null;
  const decision = canSubmitReview({
    actorId: input.reviewerId,
    posterId: task.posterId,
    taskerId: task.assignment.taskerId,
    taskStatus: toDomainTaskStatus[task.status],
    alreadyReviewed: task.reviews.length > 0,
    rating: input.rating,
    comment,
  });

  if (!decision.allowed) return failure(decision.code, decision.reason);

  const revieweeId =
    input.reviewerId === task.posterId
      ? task.assignment.taskerId
      : task.posterId;
  const unlockedAt =
    task.assignment.confirmedAt ?? task.assignment.completedAt ?? now;
  const publishAt = reviewPublishAt(unlockedAt);

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const review = await tx.review.create({
        data: {
          taskId: task.id,
          reviewerId: input.reviewerId,
          revieweeId,
          rating: input.rating,
          comment,
          publishAt,
        },
        select: { id: true },
      });

      const other = await tx.review.findFirst({
        where: { taskId: task.id, reviewerId: revieweeId },
        select: { id: true },
      });

      if (other) {
        await tx.review.updateMany({
          where: { taskId: task.id, publishedAt: null },
          data: { publishedAt: now },
        });
      }

      return { reviewId: review.id, published: Boolean(other) };
    });

    return {
      ok: true,
      ...outcome,
      publishAt: outcome.published ? now : publishAt,
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return failure("already_reviewed", "You already reviewed this task.");
    }
    throw error;
  }
}

/** Reveals reviews whose 14-day blind window has elapsed. */
export async function publishDueReviews(input: {
  now?: Date;
} = {}): Promise<PublishReviewsResult> {
  const now = input.now ?? new Date();
  const result = await prisma.review.updateMany({
    where: { publishedAt: null, publishAt: { lte: now } },
    data: { publishedAt: now },
  });

  return { published: result.count };
}

/** Everything the Reviews page needs, scoped to one participant. */
export async function getReviewOverview(
  userId: string,
): Promise<ReviewOverview> {
  const tasks = await prisma.task.findMany({
    where: {
      status: "COMPLETED",
      OR: [{ posterId: userId }, { assignment: { taskerId: userId } }],
    },
    select: {
      id: true,
      title: true,
      posterId: true,
      poster: { select: { name: true } },
      assignment: {
        select: {
          taskerId: true,
          completedAt: true,
          confirmedAt: true,
          tasker: { select: { name: true } },
        },
      },
      reviews: {
        select: {
          id: true,
          reviewerId: true,
          publishAt: true,
          publishedAt: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const opportunities: ReviewOverview["opportunities"] = [];
  const waiting: ReviewOverview["waiting"] = [];

  for (const task of tasks) {
    if (!task.assignment) continue;
    const unlockedAt =
      task.assignment.confirmedAt ?? task.assignment.completedAt;
    if (!unlockedAt) continue;

    const isPoster = task.posterId === userId;
    const counterpart = isPoster
      ? task.assignment.tasker.name
      : task.poster.name;
    const role = isPoster ? ("poster" as const) : ("tasker" as const);
    const mine = task.reviews.find((review) => review.reviewerId === userId);
    const other = task.reviews.find((review) => review.reviewerId !== userId);

    if (!mine) {
      opportunities.push({
        taskId: task.id,
        taskTitle: task.title,
        counterpart,
        role,
        publishAt: reviewPublishAt(unlockedAt),
        otherSubmitted: Boolean(other),
      });
      continue;
    }

    if (!mine.publishedAt) {
      waiting.push({
        taskId: task.id,
        taskTitle: task.title,
        counterpart,
        role,
        publishAt: mine.publishAt,
        otherSubmitted: Boolean(other),
      });
    }
  }

  const receivedRows = await prisma.review.findMany({
    where: { revieweeId: userId, publishedAt: { not: null } },
    select: {
      id: true,
      rating: true,
      comment: true,
      publishedAt: true,
      task: { select: { id: true, title: true } },
      reviewer: { select: { name: true } },
    },
    orderBy: { publishedAt: "desc" },
  });

  const received = receivedRows.map((review) => ({
    id: review.id,
    taskId: review.task.id,
    taskTitle: review.task.title,
    reviewer: review.reviewer.name,
    rating: review.rating,
    comment: review.comment,
    publishedAt: review.publishedAt,
  }));

  const averageRating =
    received.length === 0
      ? null
      : Math.round(
          (received.reduce((sum, review) => sum + review.rating, 0) /
            received.length) *
            10,
        ) / 10;

  return { averageRating, opportunities, waiting, received };
}

function toIsoString(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export type CompletionView = {
  taskId: string;
  taskStatus: TaskLifecycleStatus;
  isPoster: boolean;
  isTasker: boolean;
  assignment: {
    status: string;
    taskerName: string | null;
    completedAt: string | null;
    completionNote: string | null;
    completionUrl: string | null;
    autoReleaseAt: string | null;
    reminderSentAt: string | null;
    payoutReleasedAt: string | null;
    amountCents: number;
    platformFeeCents: number;
    payoutCents: number;
  } | null;
  dispute: {
    id: string;
    reason: string;
    openedByName: string | null;
    createdAt: string;
  } | null;
  cancellation: {
    id: string;
    reason: string;
    status: string;
    reviewDueAt: string;
    requestedByName: string | null;
  } | null;
  review: {
    unlocked: boolean;
    mine: {
      rating: number;
      comment: string | null;
      publishAt: string | null;
      publishedAt: string | null;
    } | null;
    counterpart: {
      rating: number;
      comment: string | null;
      publishedAt: string;
    } | null;
  };
};

/**
 * Participant-only snapshot for the completion panel. The Poster and the
 * assigned Tasker see the submitted evidence and payout state; everyone else
 * is rejected so completion details never leak into public task reads.
 */
export async function getCompletionView(
  viewerId: string,
  taskId: string,
): Promise<{ ok: true; view: CompletionView } | CompletionFailure> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      posterId: true,
      status: true,
      assignment: {
        select: {
          taskerId: true,
          status: true,
          completedAt: true,
          completionNote: true,
          completionUrl: true,
          autoReleaseAt: true,
          reminderSentAt: true,
          tasker: { select: { name: true } },
        },
      },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { id: true, amountCents: true, platformFeeCents: true },
      },
      disputes: {
        where: { status: "OPEN" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          reason: true,
          createdAt: true,
          openedBy: { select: { name: true } },
        },
      },
      cancellations: {
        where: { status: "OPEN" },
        orderBy: { createdAt: "desc" },
        take: 1,
        select: {
          id: true,
          reason: true,
          status: true,
          reviewDueAt: true,
          requestedBy: { select: { name: true } },
        },
      },
      reviews: {
        select: {
          reviewerId: true,
          rating: true,
          comment: true,
          publishAt: true,
          publishedAt: true,
        },
      },
    },
  });

  if (!task) return failure("not_found", "Task not found.");

  const isPoster = task.posterId === viewerId;
  const isTasker = task.assignment?.taskerId === viewerId;
  if (!isPoster && !isTasker) {
    return failure(
      "not_participant",
      "Completion details are limited to the Poster and assigned Tasker.",
    );
  }

  const payment = task.payments[0] ?? null;
  const payout = payment
    ? await prisma.payout.findUnique({
        where: { paymentId: payment.id },
        select: { releasedAt: true },
      })
    : null;

  const mine = task.reviews.find((review) => review.reviewerId === viewerId) ?? null;
  const counterpart = task.reviews.find((review) => review.reviewerId !== viewerId) ?? null;
  const dispute = task.disputes[0] ?? null;
  const cancellation = task.cancellations[0] ?? null;

  return {
    ok: true,
    view: {
      taskId: task.id,
      taskStatus: toDomainTaskStatus[task.status],
      isPoster,
      isTasker,
      assignment: task.assignment
        ? {
            status: task.assignment.status,
            taskerName: task.assignment.tasker.name,
            completedAt: toIsoString(task.assignment.completedAt),
            completionNote: task.assignment.completionNote,
            completionUrl: task.assignment.completionUrl,
            autoReleaseAt: toIsoString(task.assignment.autoReleaseAt),
            reminderSentAt: toIsoString(task.assignment.reminderSentAt),
            payoutReleasedAt: toIsoString(payout?.releasedAt),
            amountCents: payment?.amountCents ?? 0,
            platformFeeCents: payment?.platformFeeCents ?? 0,
            payoutCents:
              (payment?.amountCents ?? 0) - (payment?.platformFeeCents ?? 0),
          }
        : null,
      dispute: dispute
        ? {
            id: dispute.id,
            reason: dispute.reason,
            openedByName: dispute.openedBy.name,
            createdAt: toIsoString(dispute.createdAt) as string,
          }
        : null,
      cancellation: cancellation
        ? {
            id: cancellation.id,
            reason: cancellation.reason,
            status: cancellation.status,
            reviewDueAt: toIsoString(cancellation.reviewDueAt) as string,
            requestedByName: cancellation.requestedBy.name,
          }
        : null,
      review: {
        unlocked: task.status === "COMPLETED" || Boolean(payout?.releasedAt),
        mine: mine
          ? {
              rating: mine.rating,
              comment: mine.comment,
              publishAt: toIsoString(mine.publishAt),
              publishedAt: toIsoString(mine.publishedAt),
            }
          : null,
        counterpart:
          counterpart && counterpart.publishedAt
            ? {
                rating: counterpart.rating,
                comment: counterpart.comment,
                publishedAt: toIsoString(counterpart.publishedAt) as string,
              }
            : null,
      },
    },
  };
}
