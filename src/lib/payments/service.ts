import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import {
  buildNotificationCreateData,
  notifyUser,
  queueNotificationEmail,
} from "@/lib/notifications";
import { isUniqueViolation } from "@/lib/db/errors";
import { canApprove } from "@/lib/applications/rules";
import { toDomainApplicationStatus } from "@/lib/applications/mapping";
import { toDomainHiring, toDomainTaskStatus } from "@/lib/tasks/mapping";
import { holdExpiresAt, isHoldExpired } from "./hold";
import { platformFeeCents } from "./fee";
import {
  selectPaymentProvider,
  type PaymentProvider,
  type ProviderEvent,
} from "./provider";

export type PaymentFailureCode =
  | "not_found"
  | "forbidden"
  | "task_not_open"
  | "application_not_found"
  | "not_eligible"
  | "hold_expired"
  | "already_paid"
  | "not_pending_payment"
  | "provider_error"
  | "reconciliation_required"
  | "invalid_event";

export type PaymentFailure = {
  ok: false;
  code: PaymentFailureCode;
  reason: string;
};

export type SelectionResult =
  | {
      ok: true;
      assignment: {
        id: string;
        taskId: string;
        taskerId: string;
        holdExpiresAt: Date;
      };
      taskStatus: "pending_payment";
    }
  | PaymentFailure;

export type CheckoutResult =
  | {
      ok: true;
      paymentId: string;
      provider: string;
      checkoutUrl: string;
      amountCents: number;
      platformFeeCents: number;
      payoutCents: number;
      holdExpiresAt: Date;
    }
  | PaymentFailure;

export type EventOutcome =
  | "activated"
  | "failed"
  | "refunded"
  | "partially_refunded"
  | "ignored"
  | "duplicate"
  | "late"
  | "pending_reconciliation";

export type ProviderEventResult =
  | {
      ok: true;
      outcome: EventOutcome;
    }
  | PaymentFailure;

export type ExpiryResult = {
  expired: number;
  taskIds: string[];
};

function failure(code: PaymentFailureCode, reason: string): PaymentFailure {
  return { ok: false, code, reason };
}

/**
 * Tells every other applicant that the Poster filled the task. Their rows stay
 * SUBMITTED (ADR-0006) so they can apply again if the hold expires and the task
 * reopens; the UI derives the "Not selected" display state from the task status.
 */
async function notifyOtherApplicants(input: {
  taskId: string;
  taskTitle: string;
  selectedTaskerId: string;
  holdExpiresAt: Date;
}): Promise<void> {
  const [bids, requests] = await Promise.all([
    prisma.bid.findMany({
      where: {
        taskId: input.taskId,
        status: "SUBMITTED",
        taskerId: { not: input.selectedTaskerId },
      },
      select: { taskerId: true },
    }),
    prisma.taskRequest.findMany({
      where: {
        taskId: input.taskId,
        status: "SUBMITTED",
        taskerId: { not: input.selectedTaskerId },
      },
      select: { taskerId: true },
    }),
  ]);

  const taskerIds = [...new Set([...bids, ...requests].map((row) => row.taskerId))];
  if (taskerIds.length === 0) return;

  const href = `/tasks/${encodeURIComponent(input.taskId)}`;

  await Promise.all(
    taskerIds.map((userId) =>
      notifyUser({
        userId,
        type: "application.not_selected",
        title: "The Poster chose another Tasker",
        body: `Your application to “${input.taskTitle}” was not chosen — the task is now taken.`,
        href,
        eventKey: `application:${input.taskId}:not-selected:${input.holdExpiresAt.toISOString()}:${userId}`,
      }),
    ),
  );
}

/**
 * Selects exactly one eligible Tasker and opens the 24-hour payment hold.
 * Other applications stay SUBMITTED and new ones are blocked by the task
 * leaving the open state.
 */
export async function selectTasker(input: {
  posterId: string;
  taskId: string;
  taskerId: string;
  now?: Date;
}): Promise<SelectionResult> {
  const now = input.now ?? new Date();
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: {
      id: true,
      posterId: true,
      title: true,
      status: true,
      hiringMode: true,
    },
  });

  if (!task) return failure("not_found", "Task not found.");
  if (task.posterId !== input.posterId) {
    return failure("forbidden", "Only the Poster who owns this task can hire.");
  }
  if (task.status !== "OPEN") {
    return failure("task_not_open", "This task is not open for hiring.");
  }

  const [bid, request] = await Promise.all([
    prisma.bid.findUnique({
      where: { taskId_taskerId: { taskId: task.id, taskerId: input.taskerId } },
      select: {
        id: true,
        status: true,
      },
    }),
    prisma.taskRequest.findUnique({
      where: { taskId_taskerId: { taskId: task.id, taskerId: input.taskerId } },
      select: {
        id: true,
        status: true,
      },
    }),
  ]);

  const kind = toDomainHiring[task.hiringMode] === "bidding" ? "bid" : "request";
  const application = kind === "bid" ? bid : request;

  if (!application) {
    return failure("application_not_found", "This Tasker has not applied to the task.");
  }

  const decision = canApprove({
    applicationStatus: toDomainApplicationStatus[application.status],
    taskStatus: toDomainTaskStatus[task.status],
  });

  if (!decision.allowed) return failure("not_eligible", decision.reason);

  const expiresAt = holdExpiresAt(now);

  const assignment = await prisma.$transaction(async (tx) => {
    const moved = await tx.task.updateMany({
      where: { id: task.id, status: "OPEN" },
      data: { status: "PENDING_PAYMENT" },
    });
    if (moved.count === 0) return null;

    if (kind === "bid") {
      await tx.bid.updateMany({
        where: {
          taskId: task.id,
          taskerId: input.taskerId,
          status: "SUBMITTED",
        },
        data: { status: "ACCEPTED" },
      });
    } else {
      await tx.taskRequest.updateMany({
        where: {
          taskId: task.id,
          taskerId: input.taskerId,
          status: "SUBMITTED",
        },
        data: { status: "ACCEPTED" },
      });
    }

    return tx.assignment.upsert({
      where: { taskId: task.id },
      update: {
        taskerId: input.taskerId,
        status: "PENDING_PAYMENT",
        holdExpiresAt: expiresAt,
        activatedAt: null,
        expiredAt: null,
      },
      create: {
        taskId: task.id,
        taskerId: input.taskerId,
        status: "PENDING_PAYMENT",
        holdExpiresAt: expiresAt,
      },
      select: { id: true, taskId: true, taskerId: true, holdExpiresAt: true },
    });
  });

  if (!assignment) {
    return failure("task_not_open", "The task changed before the selection was saved.");
  }

  await notifyUser({
    userId: input.taskerId,
    type: "assignment.selected",
    title: "You were selected for a task",
    body: "Complete payment setup to activate the assignment.",
    href: `/tasks/${encodeURIComponent(input.taskId)}`,
    eventKey: `assignment:${assignment.id}:selected:${expiresAt.toISOString()}`,
  });

  await notifyOtherApplicants({
    taskId: task.id,
    taskTitle: task.title,
    selectedTaskerId: input.taskerId,
    holdExpiresAt: expiresAt,
  });

  return {
    ok: true,
    assignment: {
      id: assignment.id,
      taskId: assignment.taskId,
      taskerId: assignment.taskerId,
      holdExpiresAt: assignment.holdExpiresAt ?? expiresAt,
    },
    taskStatus: "pending_payment",
  };
}

function currencyOrDefault(currency: string | null): string {
  return currency ?? "PHP";
}

/** Opens or retries provider checkout; activation only happens on the callback. */
export async function startCheckout(input: {
  posterId: string;
  taskId: string;
  baseUrl?: string;
  now?: Date;
  provider?: PaymentProvider;
}): Promise<CheckoutResult> {
  const now = input.now ?? new Date();
  const provider = input.provider ?? selectPaymentProvider();
  const task = await prisma.task.findUnique({
    where: { id: input.taskId },
    select: {
      id: true,
      posterId: true,
      title: true,
      status: true,
      budgetCents: true,
      currency: true,
      hiringMode: true,
    },
  });

  if (!task) return failure("not_found", "Task not found.");
  if (task.posterId !== input.posterId) {
    return failure("forbidden", "Only the Poster who owns this task can pay.");
  }
  if (task.status !== "PENDING_PAYMENT") {
    return failure("not_pending_payment", "This task is not waiting for payment.");
  }

  // Bidding tasks charge the accepted bid; fixed-price tasks charge the price.
  let amountCents = task.budgetCents;
  if (toDomainHiring[task.hiringMode] === "bidding") {
    const acceptedBid = await prisma.bid.findFirst({
      where: { taskId: task.id, status: "ACCEPTED" },
      select: { amountCents: true },
    });
    if (!acceptedBid) {
      return failure("application_not_found", "The selected bid could not be found.");
    }
    amountCents = acceptedBid.amountCents;
  }

  const assignment = await prisma.assignment.findUnique({
    where: { taskId: task.id },
    select: { status: true, holdExpiresAt: true, taskerId: true },
  });

  if (!assignment || assignment.status !== "PENDING_PAYMENT") {
    return failure("not_found", "There is no payment hold for this task.");
  }

  if (isHoldExpired(assignment.holdExpiresAt, now)) {
    // Reopen the task now so the Poster sees the true state, then refuse.
    await expireAssignmentHolds({ now });
    return failure("hold_expired", "The 24-hour payment window has passed.");
  }

  const existing = await prisma.payment.findUnique({
    where: { taskId: task.id },
    select: { id: true, status: true },
  });

  if (
    existing &&
    (existing.status === "PAID_PENDING_COMPLETION" ||
      existing.status === "RELEASED")
  ) {
    return failure("already_paid", "This task is already paid.");
  }

  const fee = platformFeeCents(amountCents);
  const payment = await prisma.payment.upsert({
    where: { taskId: task.id },
    update: {
      provider: provider.name,
      amountCents,
      platformFeeCents: fee,
    },
    create: {
      taskId: task.id,
      posterId: input.posterId,
      provider: provider.name,
      status: "UNPAID",
      attemptCount: 0,
      amountCents,
      platformFeeCents: fee,
      currency: currencyOrDefault(task.currency),
    },
    select: { id: true },
  });

  let attempt = await prisma.paymentAttempt.findFirst({
    where: { paymentId: payment.id, status: { in: ["CREATING", "CHECKOUT_STARTED", "RECONCILIATION_REQUIRED"] } },
    orderBy: { createdAt: "desc" },
  });

  if (attempt?.status === "RECONCILIATION_REQUIRED") {
    return failure(
      "reconciliation_required",
      "Checkout may have been created by the provider. Verify its dashboard before retrying.",
    );
  }

  if (!attempt) {
    try {
      attempt = await prisma.$transaction(async (tx) => {
        await tx.payment.update({
          where: { id: payment.id },
          data: {
            provider: provider.name,
            status: "CHECKOUT_STARTED",
            attemptCount: { increment: 1 },
          },
        });
        return tx.paymentAttempt.create({
          data: {
            paymentId: payment.id,
            provider: provider.name,
            idempotencyKey: randomUUID(),
            amountCents,
            status: "CREATING",
          },
        });
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      attempt = await prisma.paymentAttempt.findFirst({
        where: { paymentId: payment.id, status: { in: ["CREATING", "CHECKOUT_STARTED", "RECONCILIATION_REQUIRED"] } },
        orderBy: { createdAt: "desc" },
      });
      if (!attempt) throw error;
      if (attempt.status === "RECONCILIATION_REQUIRED") {
        return failure(
          "reconciliation_required",
          "Checkout may have been created by the provider. Verify its dashboard before retrying.",
        );
      }
    }
  }

  if (attempt.checkoutUrl && attempt.providerCheckoutId) {
    return {
      ok: true,
      paymentId: payment.id,
      provider: attempt.provider,
      checkoutUrl: attempt.checkoutUrl,
      amountCents: attempt.amountCents,
      platformFeeCents: platformFeeCents(attempt.amountCents),
      payoutCents: attempt.amountCents - platformFeeCents(attempt.amountCents),
      holdExpiresAt: assignment.holdExpiresAt ?? now,
    };
  }

  if (!provider.checkoutIdempotent) {
    const claimed = await prisma.paymentAttempt.updateMany({
      where: { id: attempt.id, status: "CREATING", providerCallStarted: false },
      data: { providerCallStarted: true },
    });
    if (claimed.count === 0) {
      await prisma.paymentAttempt.updateMany({
        where: { id: attempt.id, status: "CREATING", providerCallStarted: true },
        data: { status: "RECONCILIATION_REQUIRED" },
      });
      return failure(
        "reconciliation_required",
        "Checkout may already be in progress with the provider. Verify its dashboard before retrying.",
      );
    }
  }

  const baseUrl = input.baseUrl ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  let session;
  try {
    session = await provider.createCheckout({
      taskId: task.id,
      paymentId: payment.id,
      idempotencyKey: attempt.idempotencyKey,
      amountCents,
      currency: currencyOrDefault(task.currency),
      description: task.title,
      successUrl: `${baseUrl}/checkout?taskId=${encodeURIComponent(task.id)}&payment=success`,
      cancelUrl: `${baseUrl}/checkout?taskId=${encodeURIComponent(task.id)}&payment=cancelled`,
    });
  } catch {
    if (!provider.checkoutIdempotent) {
      await prisma.paymentAttempt.update({
        where: { id: attempt.id },
        data: { status: "RECONCILIATION_REQUIRED" },
      });
      return failure(
        "reconciliation_required",
        "Checkout may have been created by the provider. Verify its dashboard before retrying.",
      );
    }
    // The provider may have accepted the request before its response timed
    // out. Keep this attempt open so a retry reuses its persisted key.
    return failure("provider_error", "The payment provider could not start checkout.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.paymentAttempt.update({
      where: { id: attempt.id },
      data: {
        providerCheckoutId: session.reference,
        providerPaymentIntentId: session.paymentIntentId,
        providerChargeId: session.chargeId,
        checkoutUrl: session.url,
        status: "CHECKOUT_STARTED",
      },
    });
    await tx.payment.update({
      where: { id: payment.id },
      data: {
        provider: session.provider,
        providerCheckoutId: session.reference,
        checkoutUrl: session.url,
      },
    });
  });

  await reconcileUnmatchedProviderEvents(provider.name, session.reference, now, session);

  return {
    ok: true,
    paymentId: payment.id,
    provider: session.provider,
    checkoutUrl: session.url,
    amountCents,
    platformFeeCents: fee,
    payoutCents: amountCents - fee,
    holdExpiresAt: assignment.holdExpiresAt ?? now,
  };
}

/*
 * Provider references are not known until checkout creation returns. Webhooks
 * received before that point remain unprocessed and are replayed when the
 * reference is attached to its durable attempt.
 */
async function reconcileUnmatchedProviderEvents(provider: string, reference: string, now: Date, ids?: Pick<ProviderEvent, "paymentIntentId" | "chargeId">) {
  const references = [reference, ids?.paymentIntentId, ids?.chargeId].filter((id): id is string => Boolean(id));
  const events = await prisma.paymentEvent.findMany({
    where: { provider, processedAt: null, OR: [
      { providerReference: { in: references } },
      { providerPaymentIntentId: { in: references } },
      { providerChargeId: { in: references } },
    ] },
    select: { eventId: true, type: true, providerReference: true, amountCents: true, providerPaymentIntentId: true, providerChargeId: true },
  });
  for (const event of events) {
    if (
      event.providerReference &&
      (event.type === "succeeded" || event.type === "failed" || event.type === "refunded" || event.type === "pending")
    ) {
      await applyProviderEvent({
        id: event.eventId,
        type: event.type,
        reference: event.providerReference,
        amountCents: event.amountCents,
        paymentIntentId: event.providerPaymentIntentId ?? undefined,
        chargeId: event.providerChargeId ?? undefined,
      }, provider, now);
    }
  }
}

type EventPayment = {
  id: string;
  taskId: string;
  posterId: string;
  amountCents: number;
  platformFeeCents: number;
  status: string;
};

async function applySucceededEvent(
  tx: Prisma.TransactionClient,
  event: { amountCents: number | null },
  payment: EventPayment,
  now: Date,
): Promise<
  | { outcome: "activated"; notificationId: string }
  | { outcome: "duplicate" | "late" | "ignored" }
> {
  if (event.amountCents !== null && event.amountCents !== payment.amountCents) {
    // Never activate on an amount that does not match the checkout snapshot.
    return { outcome: "ignored" };
  }

  const paid = await tx.payment.updateMany({
    where: {
      id: payment.id,
      status: { in: ["UNPAID", "CHECKOUT_STARTED"] },
    },
    data: { status: "PAID_PENDING_COMPLETION" },
  });

  if (paid.count === 0) return { outcome: "duplicate" };

  const assignment = await tx.assignment.findUnique({
    where: { taskId: payment.taskId },
    select: { id: true, taskerId: true, status: true, holdExpiresAt: true },
  });

  // A payment captured after the hold expired is recorded but not activated;
  // support must refund it rather than silently assigning the Tasker.
  if (
    !assignment ||
    assignment.status !== "PENDING_PAYMENT" ||
    isHoldExpired(assignment.holdExpiresAt, now)
  ) {
    return { outcome: "late" };
  }

  await tx.task.updateMany({
    where: { id: payment.taskId, status: "PENDING_PAYMENT" },
    data: { status: "ASSIGNED" },
  });

  await tx.assignment.updateMany({
    where: { taskId: payment.taskId, status: "PENDING_PAYMENT" },
    data: { status: "ACTIVE", activatedAt: now },
  });

  await tx.payout.upsert({
    where: { paymentId: payment.id },
    update: {},
    create: {
      paymentId: payment.id,
      taskerId: assignment.taskerId,
      amountCents: payment.amountCents - payment.platformFeeCents,
      platformFeeCents: payment.platformFeeCents,
    },
  });

  const notificationData = buildNotificationCreateData({
    userId: assignment.taskerId,
    type: "assignment.active",
    title: "Payment received — the task is yours",
    body: "Your assignment is active. Open the task to review its details.",
    href: `/tasks/${encodeURIComponent(payment.taskId)}`,
    eventKey: `assignment:${assignment.id}:activated:${payment.id}`,
  });
  const notification = await tx.notification.upsert({
    where: { eventKey: notificationData.eventKey },
    update: {},
    create: notificationData,
    select: { id: true },
  });

  return { outcome: "activated", notificationId: notification.id };
}

/**
 * Applies a verified provider callback exactly once. The event row and the
 * state change share one transaction, so a retry cannot double-activate.
 */
export async function handleProviderEvent(input: {
  headers: Headers;
  rawBody: string;
  now?: Date;
  provider?: PaymentProvider;
}): Promise<ProviderEventResult> {
  const now = input.now ?? new Date();
  const provider = input.provider ?? selectPaymentProvider();
  const event = await provider.parseWebhook(input.headers, input.rawBody);
  if (!event) return failure("invalid_event", "The provider event could not be verified.");

  return applyProviderEvent(event, provider.name, now);
}

async function applyProviderEvent(event: ProviderEvent, providerName: string, now: Date): Promise<ProviderEventResult> {
  let attempt;
  let payment;
  try {
    attempt = await prisma.paymentAttempt.findFirst({
      where: { provider: providerName, OR: [
        { providerCheckoutId: event.reference },
        ...(event.paymentIntentId ? [{ providerPaymentIntentId: event.paymentIntentId }] : []),
        ...(event.chargeId ? [{ providerChargeId: event.chargeId }] : []),
      ] },
      select: {
        id: true,
        paymentId: true,
        status: true,
        payment: {
          select: {
            id: true,
            taskId: true,
            posterId: true,
            amountCents: true,
            platformFeeCents: true,
            status: true,
          },
        },
      },
    });
    payment = attempt?.payment;
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      return { ok: true, outcome: event.type === "succeeded" ? "activated" : "failed" };
    }
    throw error;
  }

  try {
    const eventOutcome = await prisma.$transaction(async (tx) => {
      const recorded = await tx.paymentEvent.upsert({
        where: { provider_eventId: { provider: providerName, eventId: event.id } },
        create: {
          provider: providerName,
          eventId: event.id,
          type: event.type,
          providerReference: event.reference,
          providerPaymentIntentId: event.paymentIntentId,
          providerChargeId: event.chargeId,
          amountCents: event.amountCents,
          paymentId: payment?.id ?? null,
          attemptId: attempt?.id ?? null,
        },
        update: {},
        select: { id: true, processedAt: true },
      });

      if (attempt && (event.paymentIntentId || event.chargeId)) {
        await tx.paymentAttempt.update({
          where: { id: attempt.id },
          data: { providerPaymentIntentId: event.paymentIntentId, providerChargeId: event.chargeId },
        });
      }

      if (recorded.processedAt) return { outcome: "duplicate" as const, notificationId: undefined };

      let result: EventOutcome;
      let notificationId: string | undefined;

      if (!payment) {
        result = "pending_reconciliation";
      } else if (event.type === "pending") {
        result = "ignored";
      } else if (event.type === "succeeded") {
        if (attempt?.status === "SUCCEEDED" || attempt?.status === "REFUNDED") {
          result = "duplicate";
        } else {
          const applied = await applySucceededEvent(tx, event, payment, now);
          result = applied.outcome;
          if (result === "duplicate") {
            const currentAttempt = attempt
              ? await tx.paymentAttempt.findUnique({
                  where: { id: attempt.id },
                  select: { status: true },
                })
              : null;
            if (currentAttempt?.status !== "SUCCEEDED" && currentAttempt?.status !== "REFUNDED") {
              const currentPayment = await tx.payment.findUnique({
                where: { id: payment.id },
                select: { status: true },
              });
              if (currentPayment?.status && currentPayment.status !== "UNPAID" && currentPayment.status !== "CHECKOUT_STARTED") {
                result = "late";
              }
            }
          }
          notificationId = "notificationId" in applied ? applied.notificationId : undefined;
        }
      } else if (event.type === "failed") {
        await tx.payment.updateMany({
          where: {
            id: payment.id,
            status: { in: ["UNPAID", "CHECKOUT_STARTED"] },
          },
          data: { status: "UNPAID" },
        });
        result = "failed";
      } else if (providerName === "stripe") {
        // Stripe reports the cumulative charge refund, not a per-event delta.
        const total = event.amountCents;
        if (total === null || !Number.isSafeInteger(total) || total <= 0 || total > payment.amountCents) {
          result = "pending_reconciliation";
        } else {
          const full = total === payment.amountCents;
          const refunded = await tx.payment.updateMany({
            where: {
              id: payment.id,
              status: { in: ["PAID_PENDING_COMPLETION", "RELEASED", "DISPUTED"] },
              refundedCents: { lt: total },
            },
            data: {
              refundedCents: total,
              refundedAt: now,
              // Hold remaining funds for support review after a partial refund.
              status: full ? "REFUNDED" : "DISPUTED",
            },
          });
          if (refunded.count > 0) {
            result = full ? "refunded" : "partially_refunded";
          } else {
            const current = await tx.payment.findUnique({
              where: { id: payment.id }, select: { refundedCents: true },
            });
            result = current && current.refundedCents >= total ? "ignored" : "pending_reconciliation";
          }
        }
      } else {
        const refunded = await tx.payment.updateMany({
          where: {
            id: payment.id,
            status: { in: ["PAID_PENDING_COMPLETION", "RELEASED", "DISPUTED"] },
          },
          data: { status: "REFUNDED" },
        });
        result = refunded.count > 0 ? "refunded" : "ignored";
      }

      if (payment && result !== "pending_reconciliation") {
        await tx.paymentEvent.update({
          where: { id: recorded.id },
          data: { processedAt: now, paymentId: payment.id, attemptId: attempt?.id ?? null },
        });
      }

      if (attempt && (result === "activated" || result === "late")) {
        await tx.paymentAttempt.update({
          where: { id: attempt.id },
          data: { status: result === "activated" ? "SUCCEEDED" : "LATE" },
        });
      } else if (attempt && event.type === "failed") {
        await tx.paymentAttempt.updateMany({
          where: { id: attempt.id, status: { in: ["CREATING", "CHECKOUT_STARTED", "RECONCILIATION_REQUIRED"] } },
          data: { status: "FAILED" },
        });
      } else if (attempt && result === "refunded") {
        await tx.paymentAttempt.update({
          where: { id: attempt.id },
          data: { status: "REFUNDED" },
        });
      }

      return { outcome: result, notificationId };
    });

    if (eventOutcome.notificationId) {
      await queueNotificationEmail(eventOutcome.notificationId);
    }

    if (payment && providerName === "stripe" && event.type !== "refunded" && (event.paymentIntentId || event.chargeId)) {
      await reconcileUnmatchedProviderEvents(providerName, event.reference, now, event);
    }
    return { ok: true, outcome: eventOutcome.outcome };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: true, outcome: "duplicate" };
    throw error;
  }
}

/** Reconciles a sandbox Maya payment from its authenticated status endpoint. */
export async function refreshMayaSandboxPaymentStatus(input: { posterId: string; taskId: string; now?: Date }): Promise<ProviderEventResult | null> {
  if (process.env.MAYA_MODE !== "sandbox" || process.env.PAYMENT_PROVIDER !== "maya") return null;
  const payment = await prisma.payment.findFirst({
    where: { taskId: input.taskId, posterId: input.posterId, provider: "maya", status: { in: ["CHECKOUT_STARTED", "UNPAID"] } },
    select: { providerCheckoutId: true },
  });
  if (!payment?.providerCheckoutId) return null;
  const provider = selectPaymentProvider();
  if (provider.name !== "maya" || !provider.getPaymentStatus) return null;
  let event: ProviderEvent | null;
  try {
    event = await provider.getPaymentStatus(payment.providerCheckoutId);
  } catch {
    return failure("provider_error", "We couldn’t verify the previous Maya checkout. Please try again shortly.");
  }
  if (!event) {
    return failure("provider_error", "We couldn’t verify the previous Maya checkout. Please try again shortly.");
  }
  return applyProviderEvent(event, provider.name, input.now ?? new Date());
}

/**
 * Reopens tasks whose 24-hour hold expired unpaid. The selected application
 * returns to the pending pool with the other applications.
 */
export async function expireAssignmentHolds(input: {
  now?: Date;
} = {}): Promise<ExpiryResult> {
  const now = input.now ?? new Date();
  const due = await prisma.assignment.findMany({
    where: {
      status: "PENDING_PAYMENT",
      holdExpiresAt: { lte: now },
    },
    select: {
      id: true,
      taskId: true,
      taskerId: true,
      holdExpiresAt: true,
      task: { select: { posterId: true, title: true } },
    },
  });

  const expiredTaskIds: string[] = [];

  for (const assignment of due) {
    const expired = await prisma.$transaction(async (tx) => {
      const updated = await tx.assignment.updateMany({
        where: { id: assignment.id, status: "PENDING_PAYMENT" },
        data: { status: "EXPIRED", expiredAt: now },
      });
      if (updated.count === 0) return false;

      await tx.task.updateMany({
        where: { id: assignment.taskId, status: "PENDING_PAYMENT" },
        data: { status: "OPEN" },
      });
      await tx.bid.updateMany({
        where: {
          taskId: assignment.taskId,
          taskerId: assignment.taskerId,
          status: "ACCEPTED",
        },
        data: { status: "SUBMITTED" },
      });
      await tx.taskRequest.updateMany({
        where: {
          taskId: assignment.taskId,
          taskerId: assignment.taskerId,
          status: "ACCEPTED",
        },
        data: { status: "SUBMITTED" },
      });
      await tx.payment.updateMany({
        where: {
          taskId: assignment.taskId,
          status: { in: ["UNPAID", "CHECKOUT_STARTED"] },
        },
        data: { status: "UNPAID" },
      });

      return true;
    });

    if (expired) expiredTaskIds.push(assignment.taskId);
  }

  for (const taskId of expiredTaskIds) {
    const assignment = due.find((item) => item.taskId === taskId);
    if (!assignment) continue;

    await notifyUser({
      userId: assignment.task.posterId,
      type: "assignment.hold_expired",
      title: "Payment window expired — the task reopened",
      body: "The selected Tasker was released and your task is open again.",
      href: `/tasks/${encodeURIComponent(assignment.taskId)}`,
      eventKey: `assignment:${assignment.id}:hold-expired:${assignment.holdExpiresAt?.toISOString()}:${assignment.task.posterId}`,
    });

    await notifyUser({
      userId: assignment.taskerId,
      type: "application.reopened",
      title: "That task reopened",
      body: `The 24-hour payment window ended, so “${assignment.task.title}” is open again. Your application is pending with the others.`,
      href: `/tasks/${encodeURIComponent(assignment.taskId)}`,
      eventKey: `application:${assignment.taskId}:reopened:${assignment.holdExpiresAt?.toISOString()}:${assignment.taskerId}`,
    });
  }

  return { expired: expiredTaskIds.length, taskIds: expiredTaskIds };
}
