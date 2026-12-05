import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, disputeCompletionMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  disputeCompletionMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  requireUser: requireUserMock,
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
}));
vi.mock("@/lib/completion/service", () => ({
  disputeCompletion: disputeCompletionMock,
}));

import { POST } from "./route";

const request = (body: unknown = {}) =>
  POST(
    new Request("https://example.test/api/tasks/task_1/dispute", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "task_1" }) },
  );

describe("POST /api/tasks/[id]/dispute", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({
      session: { user: { id: "poster_1" } },
      response: null,
    });
  });

  it("opens a dispute for a participant", async () => {
    const result = { ok: true, disputeId: "dispute_1", taskId: "task_1" };
    disputeCompletionMock.mockResolvedValue(result);

    const response = await request({ reason: "The work was incomplete." });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: result });
    expect(disputeCompletionMock).toHaveBeenCalledWith({
      actorId: "poster_1",
      taskId: "task_1",
      reason: "The work was incomplete.",
    });
  });

  it("maps an empty reason to a bad request", async () => {
    disputeCompletionMock.mockResolvedValue({
      ok: false,
      code: "invalid_reason",
      reason: "Explain the dispute before opening it.",
    });

    const response = await request({ reason: "" });

    expect(response.status).toBe(400);
    expect(await response.json()).toMatchObject({ code: "invalid_reason" });
  });
});
