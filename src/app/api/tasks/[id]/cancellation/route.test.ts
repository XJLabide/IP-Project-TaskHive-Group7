import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, requestCancellationMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  requestCancellationMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  requireUser: requireUserMock,
}));
vi.mock("@/lib/support/service", () => ({ requestCancellation: requestCancellationMock }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "task_1" }) };
const request = (body: unknown = {}) =>
  POST(
    new Request("https://example.test/api/tasks/task_1/cancellation", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    context,
  );

describe("POST /api/tasks/[id]/cancellation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "poster_1" } }, response: null });
  });

  it("opens a cancellation review", async () => {
    requestCancellationMock.mockResolvedValue({ ok: true, caseId: "cancel_1" });

    const response = await request({ reason: "The Tasker is no longer available." });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { ok: true, caseId: "cancel_1" } });
    expect(requestCancellationMock).toHaveBeenCalledWith({
      actorId: "poster_1",
      taskId: "task_1",
      reason: "The Tasker is no longer available.",
    });
  });

  it("maps a too-short reason to 400", async () => {
    requestCancellationMock.mockResolvedValue({
      ok: false,
      code: "invalid_reason",
      reason: "Explain the cancellation in at least 10 characters.",
    });

    expect((await request({ reason: "short" })).status).toBe(400);
  });

  it("rejects guests before touching support", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request({ reason: "A valid cancellation reason" })).toBe(authResponse);
    expect(requestCancellationMock).not.toHaveBeenCalled();
  });
});
