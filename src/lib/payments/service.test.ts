import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  prismaMock,
  txMock,
  notifyUserMock,
  buildNotificationCreateDataMock,
  queueNotificationEmailMock,
} = vi.hoisted(() => {
  const txMock = {
    task: { updateMany: vi.fn() },
    bid: { updateMany: vi.fn() },
    taskRequest: { updateMany: vi.fn() },
    assignment: {
      upsert: vi.fn(),
      updateMany: vi.fn(),
      findUnique: vi.fn(),
    },
    payment: { findUnique: vi.fn(), update: vi.fn(), updateMany: vi.fn() },
    paymentAttempt: {
      create: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    payout: { upsert: vi.fn() },
    paymentEvent: { create: vi.fn(), update: vi.fn(), upsert: vi.fn() },
    notification: { upsert: vi.fn() },
  };

  const prismaMock = {
    task: { findUnique: vi.fn() },
    bid: { findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
    taskRequest: { findUnique: vi.fn(), findMany: vi.fn() },
    assignment: { findUnique: vi.fn(), findMany: vi.fn() },
    payment: {
      findUnique: vi.fn(),
      findFirst: vi.fn(),
      upsert: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    paymentAttempt: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    paymentEvent: { findMany: vi.fn() },
    payout: { upsert: vi.fn() },
    $transaction: vi.fn(),
  };

  return {
    prismaMock,
    txMock,
    notifyUserMock: vi.fn(),
    buildNotificationCreateDataMock: vi.fn((input) => ({
      ...input,
      eventKey: `hashed:${input.eventKey}`,
      href: input.href ?? "/my-work",
      emailStatus: "PENDING",
    })),
    queueNotificationEmailMock: vi.fn(),
  };
});

vi.mock("@/lib/prisma", () => ({ prisma: prismaMock }));
vi.mock("@/lib/notifications", () => ({
  notifyUser: notifyUserMock,
  buildNotificationCreateData: buildNotificationCreateDataMock,
  queueNotificationEmail: queueNotificationEmailMock,
}));

import {
  expireAssignmentHolds,
  handleProviderEvent,
  selectTasker,
  startCheckout,
} from "./service";
import { fakeProvider } from "./provider";

const now = new Date("2026-10-26T10:00:00.000Z");
const holdExpiresAt = new Date("2026-10-27T10:00:00.000Z");

const openTask = {
  id: "task_1",
  posterId: "poster_1",
  title: "Pick up groceries",
  status: "OPEN",
  hiringMode: "BIDDING",
  budgetCents: 45000,
  currency: "PHP",
};

const verifiedBid = {
  id: "bid_1",
  status: "SUBMITTED",
};

beforeEach(() => {
  vi.clearAllMocks();
  prismaMock.$transaction.mockImplementation(
    async (callback: (tx: typeof txMock) => unknown) => callback(txMock),
  );
  prismaMock.task.findUnique.mockResolvedValue(openTask);
  prismaMock.bid.findUnique.mockResolvedValue(verifiedBid);
  prismaMock.bid.findFirst.mockResolvedValue({ amountCents: 45000 });
  prismaMock.bid.findMany.mockResolvedValue([]);
  prismaMock.taskRequest.findUnique.mockResolvedValue(null);
  prismaMock.taskRequest.findMany.mockResolvedValue([]);
  prismaMock.assignment.findUnique.mockResolvedValue({
    status: "PENDING_PAYMENT",
    holdExpiresAt,
    taskerId: "tasker_1",
  });
  prismaMock.assignment.findMany.mockResolvedValue([]);
  prismaMock.payment.findUnique.mockResolvedValue(null);
  prismaMock.payment.findFirst.mockResolvedValue(null);
  prismaMock.payment.upsert.mockResolvedValue({ id: "payment_1" });
  prismaMock.payment.update.mockResolvedValue({});
  prismaMock.paymentAttempt.findFirst.mockResolvedValue(null);
  prismaMock.paymentAttempt.create.mockResolvedValue({
    id: "attempt_1",
    paymentId: "payment_1",
    provider: "fake",
    idempotencyKey: "taskhive:payment_1:key_1",
    providerCheckoutId: null,
    checkoutUrl: null,
    amountCents: 45000,
    status: "CREATING",
  });
  prismaMock.paymentAttempt.update.mockResolvedValue({});
  prismaMock.paymentAttempt.updateMany.mockResolvedValue({ count: 1 });
  prismaMock.paymentEvent.findMany.mockResolvedValue([]);

  txMock.task.updateMany.mockResolvedValue({ count: 1 });
  txMock.bid.updateMany.mockResolvedValue({ count: 1 });
  txMock.taskRequest.updateMany.mockResolvedValue({ count: 0 });
  txMock.assignment.updateMany.mockResolvedValue({ count: 1 });
  txMock.assignment.findUnique.mockResolvedValue({
    id: "assignment_1",
    taskerId: "tasker_1",
    status: "PENDING_PAYMENT",
    holdExpiresAt,
  });
  txMock.assignment.upsert.mockResolvedValue({
    id: "assignment_1",
    taskId: "task_1",
    taskerId: "tasker_1",
    holdExpiresAt,
  });
  txMock.payment.updateMany.mockResolvedValue({ count: 1 });
  txMock.payment.update.mockResolvedValue({});
  txMock.payment.findUnique.mockResolvedValue({ status: "CHECKOUT_STARTED" });
  txMock.paymentAttempt.create.mockResolvedValue({
    id: "attempt_1",
    paymentId: "payment_1",
    provider: "fake",
    idempotencyKey: "taskhive:payment_1:key_1",
    providerCheckoutId: null,
    checkoutUrl: null,
    amountCents: 45000,
    status: "CREATING",
  });
  txMock.paymentAttempt.update.mockResolvedValue({});
  txMock.paymentAttempt.updateMany.mockResolvedValue({ count: 1 });
  txMock.paymentAttempt.findUnique.mockResolvedValue({ status: "CHECKOUT_STARTED" });
  txMock.payout.upsert.mockResolvedValue({});
  txMock.paymentEvent.create.mockResolvedValue({ id: "event_1" });
  txMock.paymentEvent.upsert.mockImplementation(async (input: { create: Record<string, unknown> }) => ({
    id: "event_1",
    processedAt: null,
    ...input.create,
  }));
  txMock.paymentEvent.update.mockResolvedValue({});
  txMock.notification.upsert.mockResolvedValue({ id: "notification_1" });
  queueNotificationEmailMock.mockResolvedValue(true);
});

describe("selecting a Tasker", () => {
  it("opens a 24-hour hold and accepts only the selected application", async () => {
    const result = await selectTasker({
      posterId: "poster_1",
      taskId: "task_1",
      taskerId: "tasker_1",
      now,
    });

    expect(result).toMatchObject({
      ok: true,
      taskStatus: "pending_payment",
      assignment: { id: "assignment_1", taskerId: "tasker_1" },
    });
    expect(result.ok && result.assignment.holdExpiresAt.toISOString()).toBe(
      "2026-10-27T10:00:00.000Z",
    );
    expect(txMock.task.updateMany).toHaveBeenCalledWith({
      where: { id: "task_1", status: "OPEN" },
      data: { status: "PENDING_PAYMENT" },
    });
    expect(txMock.bid.updateMany).toHaveBeenCalledWith({
      where: { taskId: "task_1", taskerId: "tasker_1", status: "SUBMITTED" },
      data: { status: "ACCEPTED" },
    });
    expect(txMock.assignment.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { taskId: "task_1" },
        create: expect.objectContaining({
          status: "PENDING_PAYMENT",
          holdExpiresAt,
        }),
      }),
    );
    expect(notifyUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "tasker_1",
        type: "assignment.selected",
        eventKey: `assignment:assignment_1:selected:${holdExpiresAt.toISOString()}`,
      }),
    );
  });

  it("tells every other applicant that the Poster chose someone else", async () => {
    prismaMock.bid.findMany.mockResolvedValue([
      { taskerId: "tasker_2" },
      { taskerId: "tasker_3" },
    ]);
    prismaMock.taskRequest.findMany.mockResolvedValue([{ taskerId: "tasker_2" }]);

    await selectTasker({
      posterId: "poster_1",
      taskId: "task_1",
      taskerId: "tasker_1",
      now,
    });

    expect(prismaMock.bid.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          taskId: "task_1",
          status: "SUBMITTED",
          taskerId: { not: "tasker_1" },
        },
      }),
    );
    expect(prismaMock.taskRequest.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          taskId: "task_1",
          status: "SUBMITTED",
          taskerId: { not: "tasker_1" },
        },
      }),
    );

    // One notice per distinct applicant, even when they appear in both tables.
    expect(notifyUserMock).toHaveBeenCalledTimes(3);
    expect(notifyUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "tasker_2",
        type: "application.not_selected",
        title: "The Poster chose another Tasker",
        href: "/tasks/task_1",
        eventKey: `application:task_1:not-selected:${holdExpiresAt.toISOString()}:tasker_2`,
      }),
    );
    expect(notifyUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "tasker_3",
        type: "application.not_selected",
      }),
    );
    expect(notifyUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "tasker_1",
        type: "assignment.selected",
      }),
    );
  });

  it("sends no rejection notice when no one else applied", async () => {
    await selectTasker({
      posterId: "poster_1",
      taskId: "task_1",
      taskerId: "tasker_1",
      now,
    });

    expect(notifyUserMock).toHaveBeenCalledTimes(1);
    expect(notifyUserMock).toHaveBeenCalledWith(
      expect.objectContaining({ type: "assignment.selected" }),
    );
  });

  it("refuses non-open tasks and other Posters", async () => {
    prismaMock.bid.findUnique.mockResolvedValue(verifiedBid);
    prismaMock.task.findUnique.mockResolvedValue({ ...openTask, status: "CANCELLED" });
    expect(
      await selectTasker({ posterId: "poster_1", taskId: "task_1", taskerId: "tasker_1" }),
    ).toMatchObject({ ok: false, code: "task_not_open" });

    prismaMock.task.findUnique.mockResolvedValue(openTask);
    expect(
      await selectTasker({ posterId: "someone_else", taskId: "task_1", taskerId: "tasker_1" }),
    ).toMatchObject({ ok: false, code: "forbidden" });
  });

  it("refuses a Tasker who never applied", async () => {
    prismaMock.bid.findUnique.mockResolvedValue(null);

    expect(
      await selectTasker({ posterId: "poster_1", taskId: "task_1", taskerId: "tasker_1" }),
    ).toMatchObject({ ok: false, code: "application_not_found" });
  });
});

describe("starting checkout", () => {
  const pendingTask = { ...openTask, status: "PENDING_PAYMENT" };

  beforeEach(() => {
    prismaMock.task.findUnique.mockResolvedValue(pendingTask);
  });

  it("snapshots the 5% fee and opens a provider session", async () => {
    const result = await startCheckout({
      posterId: "poster_1",
      taskId: "task_1",
      now,
      provider: fakeProvider(),
    });

    expect(result).toMatchObject({
      ok: true,
      amountCents: 45000,
      platformFeeCents: 2250,
      payoutCents: 42750,
      provider: "fake",
      checkoutUrl: "/preview?checkout=payment_1",
    });
    expect(prismaMock.payment.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { taskId: "task_1" },
        create: expect.objectContaining({
          amountCents: 45000,
          platformFeeCents: 2250,
          status: "UNPAID",
          attemptCount: 0,
        }),
      }),
    );
    expect(txMock.payment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ providerCheckoutId: "fake_cs_taskhive:payment_1:key_1" }),
      }),
    );
    expect(txMock.paymentAttempt.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          paymentId: "payment_1",
          provider: "fake",
          idempotencyKey: expect.stringMatching(/^[0-9a-f-]{36}$/i),
          status: "CREATING",
        }),
      }),
    );
  });

  it("shares one persisted idempotency key across concurrent checkout requests", async () => {
    const attempt = {
      id: "attempt_1",
      paymentId: "payment_1",
      provider: "fake",
      idempotencyKey: "taskhive:payment_1:stable-key",
      providerCheckoutId: null,
      checkoutUrl: null,
      amountCents: 45000,
      status: "CREATING",
    };
    prismaMock.paymentAttempt.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(attempt);
    txMock.paymentAttempt.create
      .mockResolvedValueOnce(attempt)
      .mockRejectedValueOnce({ code: "P2002" });
    const provider = fakeProvider();
    const createCheckout = vi.spyOn(provider, "createCheckout");

    const results = await Promise.all([
      startCheckout({ posterId: "poster_1", taskId: "task_1", now, provider }),
      startCheckout({ posterId: "poster_1", taskId: "task_1", now, provider }),
    ]);

    expect(results.every((result) => result.ok)).toBe(true);
    expect(createCheckout).toHaveBeenCalledTimes(2);
    expect(createCheckout.mock.calls.map(([input]) => input.idempotencyKey)).toEqual([
      "taskhive:payment_1:stable-key",
      "taskhive:payment_1:stable-key",
    ]);
  });

  it("reuses the attempt key after an ambiguous provider timeout", async () => {
    const attempt = {
      id: "attempt_1",
      paymentId: "payment_1",
      provider: "fake",
      idempotencyKey: "taskhive:payment_1:retry-key",
      providerCheckoutId: null,
      checkoutUrl: null,
      amountCents: 45000,
      status: "CREATING",
    };
    prismaMock.paymentAttempt.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(attempt);
    txMock.paymentAttempt.create.mockResolvedValueOnce(attempt);
    const provider = fakeProvider();
    const createCheckout = vi.spyOn(provider, "createCheckout")
      .mockRejectedValueOnce(new Error("response timed out"))
      .mockResolvedValueOnce({
        provider: "fake",
        reference: "fake_cs_taskhive:payment_1:retry-key",
        url: "/preview?checkout=payment_1",
      });

    expect(await startCheckout({ posterId: "poster_1", taskId: "task_1", now, provider }))
      .toMatchObject({ ok: false, code: "provider_error" });
    expect(await startCheckout({ posterId: "poster_1", taskId: "task_1", now, provider }))
      .toMatchObject({ ok: true, checkoutUrl: "/preview?checkout=payment_1" });
    expect(createCheckout.mock.calls.map(([input]) => input.idempotencyKey)).toEqual([
      "taskhive:payment_1:retry-key",
      "taskhive:payment_1:retry-key",
    ]);
  });

  it("requires reconciliation instead of retrying an ambiguous non-idempotent provider request", async () => {
    const attempt = {
      id: "attempt_1",
      paymentId: "payment_1",
      provider: "maya",
      idempotencyKey: "a-provider-reference",
      providerCheckoutId: null,
      checkoutUrl: null,
      amountCents: 45000,
      status: "CREATING",
    };
    prismaMock.paymentAttempt.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...attempt, status: "RECONCILIATION_REQUIRED" });
    txMock.paymentAttempt.create.mockResolvedValueOnce(attempt);
    const provider = fakeProvider();
    provider.name = "maya";
    provider.checkoutIdempotent = false;
    const createCheckout = vi.spyOn(provider, "createCheckout").mockRejectedValue(new Error("timeout"));

    expect(await startCheckout({ posterId: "poster_1", taskId: "task_1", now, provider }))
      .toMatchObject({ ok: false, code: "reconciliation_required" });
    expect(prismaMock.paymentAttempt.update).toHaveBeenCalledWith({
      where: { id: "attempt_1" },
      data: { status: "RECONCILIATION_REQUIRED" },
    });
    expect(await startCheckout({ posterId: "poster_1", taskId: "task_1", now, provider }))
      .toMatchObject({ ok: false, code: "reconciliation_required" });
    expect(createCheckout).toHaveBeenCalledTimes(1);
  });

  it("claims a non-idempotent provider call once across concurrent requests", async () => {
    const attempt = {
      id: "attempt_1",
      paymentId: "payment_1",
      provider: "maya",
      idempotencyKey: "a-provider-reference",
      providerCheckoutId: null,
      checkoutUrl: null,
      amountCents: 45000,
      status: "CREATING",
      providerCallStarted: false,
    };
    prismaMock.paymentAttempt.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(attempt);
    txMock.paymentAttempt.create
      .mockResolvedValueOnce(attempt)
      .mockRejectedValueOnce({ code: "P2002" });
    prismaMock.paymentAttempt.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    const provider = fakeProvider();
    provider.name = "maya";
    provider.checkoutIdempotent = false;
    const createCheckout = vi.spyOn(provider, "createCheckout");

    const results = await Promise.all([
      startCheckout({ posterId: "poster_1", taskId: "task_1", now, provider }),
      startCheckout({ posterId: "poster_1", taskId: "task_1", now, provider }),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect(results.filter((result) => !result.ok && result.code === "reconciliation_required")).toHaveLength(1);
    expect(createCheckout).toHaveBeenCalledTimes(1);
  });

  it("reconciles a successful webhook that arrives before checkout creation returns", async () => {
    const provider = fakeProvider();
    provider.createCheckout = async (checkout) => {
      const callback = await handleProviderEvent({
        headers: new Headers(),
        rawBody: JSON.stringify({
          id: "evt_early",
          type: "succeeded",
          reference: `fake_cs_${checkout.idempotencyKey}`,
        }),
        now,
        provider,
      });
      expect(callback).toMatchObject({ ok: true });
      return {
        provider: provider.name,
        reference: `fake_cs_${checkout.idempotencyKey}`,
        url: `/preview?checkout=${checkout.paymentId}`,
      };
    };
    prismaMock.paymentAttempt.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        id: "attempt_1",
        paymentId: "payment_1",
        provider: "fake",
        idempotencyKey: "taskhive:payment_1:key_1",
        providerCheckoutId: "fake_cs_taskhive:payment_1:key_1",
        checkoutUrl: "/preview?checkout=payment_1",
        amountCents: 45000,
        status: "CHECKOUT_STARTED",
        payment: {
          id: "payment_1",
          taskId: "task_1",
          posterId: "poster_1",
          amountCents: 45000,
          platformFeeCents: 2250,
          status: "CHECKOUT_STARTED",
        },
      });
    prismaMock.paymentEvent.findMany.mockResolvedValue([{
      eventId: "evt_early",
      type: "succeeded",
      providerReference: "fake_cs_taskhive:payment_1:key_1",
      amountCents: null,
    }]);

    await startCheckout({ posterId: "poster_1", taskId: "task_1", now, provider });

    expect(txMock.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "payment_1", status: { in: ["UNPAID", "CHECKOUT_STARTED"] } },
      data: { status: "PAID_PENDING_COMPLETION" },
    });
    expect(txMock.assignment.updateMany).toHaveBeenCalledWith({
      where: { taskId: "task_1", status: "PENDING_PAYMENT" },
      data: { status: "ACTIVE", activatedAt: now },
    });
  });

  it("uses the accepted bid amount on bidding tasks", async () => {
    prismaMock.bid.findFirst.mockResolvedValue({ amountCents: 50000 });

    const result = await startCheckout({
      posterId: "poster_1",
      taskId: "task_1",
      now,
      provider: fakeProvider(),
    });

    expect(result).toMatchObject({
      ok: true,
      amountCents: 50000,
      platformFeeCents: 2500,
      payoutCents: 47500,
    });
  });

  it("refuses an expired hold or an already-paid task", async () => {
    prismaMock.assignment.findUnique.mockResolvedValue({
      status: "PENDING_PAYMENT",
      holdExpiresAt: new Date("2026-10-26T09:00:00.000Z"),
      taskerId: "tasker_1",
    });
    expect(
      await startCheckout({ posterId: "poster_1", taskId: "task_1", now }),
    ).toMatchObject({ ok: false, code: "hold_expired" });

    prismaMock.assignment.findUnique.mockResolvedValue({
      status: "PENDING_PAYMENT",
      holdExpiresAt,
      taskerId: "tasker_1",
    });
    prismaMock.payment.findUnique.mockResolvedValue({
      id: "payment_1",
      status: "PAID_PENDING_COMPLETION",
    });
    expect(
      await startCheckout({ posterId: "poster_1", taskId: "task_1", now }),
    ).toMatchObject({ ok: false, code: "already_paid" });
  });
});

describe("provider callbacks", () => {
  const payment = {
    id: "payment_1",
    taskId: "task_1",
    posterId: "poster_1",
    amountCents: 45000,
    platformFeeCents: 2250,
    status: "CHECKOUT_STARTED",
  };

  function fakeEvent(event: Record<string, unknown>) {
    return handleProviderEvent({
      headers: new Headers(),
      rawBody: JSON.stringify(event),
      now,
      provider: fakeProvider(),
    });
  }

  beforeEach(() => {
    prismaMock.paymentAttempt.findFirst.mockResolvedValue({
      id: "attempt_1",
      paymentId: payment.id,
      status: "CHECKOUT_STARTED",
      payment,
    });
  });

  it("activates the assignment and records the net payout once", async () => {
    const result = await fakeEvent({
      id: "evt_1",
      type: "succeeded",
      reference: "fake_cs_payment_1",
    });

    expect(result).toEqual({ ok: true, outcome: "activated" });
    expect(txMock.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "payment_1", status: { in: ["UNPAID", "CHECKOUT_STARTED"] } },
      data: { status: "PAID_PENDING_COMPLETION" },
    });
    expect(txMock.task.updateMany).toHaveBeenCalledWith({
      where: { id: "task_1", status: "PENDING_PAYMENT" },
      data: { status: "ASSIGNED" },
    });
    expect(txMock.assignment.updateMany).toHaveBeenCalledWith({
      where: { taskId: "task_1", status: "PENDING_PAYMENT" },
      data: { status: "ACTIVE", activatedAt: now },
    });
    expect(txMock.payout.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: {
          paymentId: "payment_1",
          taskerId: "tasker_1",
          amountCents: 42750,
          platformFeeCents: 2250,
        },
      }),
    );
    expect(txMock.notification.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { eventKey: "hashed:assignment:assignment_1:activated:payment_1" },
        create: expect.objectContaining({
          userId: "tasker_1",
          type: "assignment.active",
          emailStatus: "PENDING",
        }),
      }),
    );
    expect(queueNotificationEmailMock).toHaveBeenCalledWith("notification_1");
  });

  it("keeps a payment event retryable if its notification row cannot be persisted", async () => {
    txMock.notification.upsert.mockRejectedValue(new Error("database unavailable"));

    await expect(
      fakeEvent({
        id: "evt_1",
        type: "succeeded",
        reference: "fake_cs_payment_1",
      }),
    ).rejects.toThrow("database unavailable");

    expect(txMock.paymentEvent.update).not.toHaveBeenCalled();
    expect(queueNotificationEmailMock).not.toHaveBeenCalled();
  });

  it("records but does not activate a payment that arrives after expiry", async () => {
    txMock.assignment.findUnique.mockResolvedValue({
      taskerId: "tasker_1",
      status: "EXPIRED",
      holdExpiresAt,
    });

    const result = await fakeEvent({
      id: "evt_late",
      type: "succeeded",
      reference: "fake_cs_payment_1",
    });

    expect(result).toEqual({ ok: true, outcome: "late" });
    expect(txMock.assignment.updateMany).not.toHaveBeenCalled();
    expect(txMock.payout.upsert).not.toHaveBeenCalled();
  });

  it("flags a second successful checkout attempt after another attempt paid", async () => {
    txMock.payment.updateMany.mockResolvedValue({ count: 0 });
    txMock.payment.findUnique.mockResolvedValue({ status: "PAID_PENDING_COMPLETION" });

    const result = await fakeEvent({
      id: "evt_second_capture",
      type: "succeeded",
      reference: "fake_cs_attempt_2",
    });

    expect(result).toEqual({ ok: true, outcome: "late" });
    expect(txMock.paymentAttempt.update).toHaveBeenCalledWith({
      where: { id: "attempt_1" },
      data: { status: "LATE" },
    });
  });

  it("keeps a duplicate success event for the same attempt out of LATE", async () => {
    txMock.payment.updateMany.mockResolvedValue({ count: 0 });
    txMock.paymentAttempt.findUnique.mockResolvedValue({ status: "SUCCEEDED" });
    txMock.payment.findUnique.mockResolvedValue({ status: "PAID_PENDING_COMPLETION" });

    const result = await fakeEvent({
      id: "evt_same_attempt_again",
      type: "succeeded",
      reference: "fake_cs_attempt_1",
    });

    expect(result).toEqual({ ok: true, outcome: "duplicate" });
    expect(txMock.paymentAttempt.update).not.toHaveBeenCalledWith({
      where: { id: "attempt_1" },
      data: { status: "LATE" },
    });
  });

  it("treats a repeated event id as a duplicate", async () => {
    txMock.paymentEvent.upsert.mockRejectedValue({ code: "P2002" });

    const result = await fakeEvent({
      id: "evt_1",
      type: "succeeded",
      reference: "fake_cs_payment_1",
    });

    expect(result).toEqual({ ok: true, outcome: "duplicate" });
    expect(txMock.payment.updateMany).not.toHaveBeenCalled();
  });

  it("returns a failed payment to unpaid without touching the hold", async () => {
    const result = await fakeEvent({
      id: "evt_failed",
      type: "failed",
      reference: "fake_cs_payment_1",
    });

    expect(result).toEqual({ ok: true, outcome: "failed" });
    expect(txMock.payment.updateMany).toHaveBeenCalledWith({
      where: { id: "payment_1", status: { in: ["UNPAID", "CHECKOUT_STARTED"] } },
      data: { status: "UNPAID" },
    });
    expect(txMock.task.updateMany).not.toHaveBeenCalled();
  });

  it("marks a refund and ignores an unknown reference", async () => {
    expect(
      await fakeEvent({ id: "evt_refund", type: "refunded", reference: "fake_cs_payment_1" }),
    ).toEqual({ ok: true, outcome: "refunded" });

    prismaMock.paymentAttempt.findFirst.mockResolvedValue(null);
    expect(
      await fakeEvent({ id: "evt_unknown", type: "succeeded", reference: "cs_unknown" }),
    ).toEqual({ ok: true, outcome: "pending_reconciliation" });
  });

  it("ignores a refund for a payment that was never captured", async () => {
    txMock.payment.updateMany.mockResolvedValue({ count: 0 });

    expect(
      await fakeEvent({ id: "evt_refund_unpaid", type: "refunded", reference: "fake_cs_payment_1" }),
    ).toEqual({ ok: true, outcome: "ignored" });
  });

  it("rejects an unverifiable event", async () => {
    expect(
      await handleProviderEvent({
        headers: new Headers(),
        rawBody: "not-json",
        provider: fakeProvider(),
      }),
    ).toMatchObject({ ok: false, code: "invalid_event" });
  });
});

describe("expiring payment holds", () => {
  it("reopens the task and returns the selected application to the pool", async () => {
    prismaMock.assignment.findMany.mockResolvedValue([
      {
        id: "assignment_1",
        taskId: "task_1",
        taskerId: "tasker_1",
        holdExpiresAt,
        task: { posterId: "poster_1", title: "Pick up groceries" },
      },
    ]);

    const result = await expireAssignmentHolds({ now });

    expect(result).toEqual({ expired: 1, taskIds: ["task_1"] });
    expect(txMock.assignment.updateMany).toHaveBeenCalledWith({
      where: { id: "assignment_1", status: "PENDING_PAYMENT" },
      data: { status: "EXPIRED", expiredAt: now },
    });
    expect(txMock.task.updateMany).toHaveBeenCalledWith({
      where: { id: "task_1", status: "PENDING_PAYMENT" },
      data: { status: "OPEN" },
    });
    expect(txMock.bid.updateMany).toHaveBeenCalledWith({
      where: { taskId: "task_1", taskerId: "tasker_1", status: "ACCEPTED" },
      data: { status: "SUBMITTED" },
    });
    expect(notifyUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "poster_1",
        type: "assignment.hold_expired",
        eventKey: `assignment:assignment_1:hold-expired:${holdExpiresAt.toISOString()}:poster_1`,
      }),
    );
    expect(notifyUserMock).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "tasker_1",
        type: "application.reopened",
        eventKey: `application:task_1:reopened:${holdExpiresAt.toISOString()}:tasker_1`,
      }),
    );
  });

  it("does not count an assignment another worker already expired", async () => {
    prismaMock.assignment.findMany.mockResolvedValue([
      {
        id: "assignment_1",
        taskId: "task_1",
        taskerId: "tasker_1",
        task: { posterId: "poster_1", title: "Pick up groceries" },
      },
    ]);
    txMock.assignment.updateMany.mockResolvedValue({ count: 0 });

    expect(await expireAssignmentHolds({ now })).toEqual({ expired: 0, taskIds: [] });
  });
});
