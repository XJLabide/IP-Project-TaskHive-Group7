import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, confirmCompletionMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  confirmCompletionMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  requireUser: requireUserMock,
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
}));
vi.mock("@/lib/completion/service", () => ({
  confirmCompletion: confirmCompletionMock,
}));

import { POST } from "./route";

const request = () =>
  POST(
    new Request("https://example.test/api/tasks/task_1/confirm", { method: "POST" }),
    { params: Promise.resolve({ id: "task_1" }) },
  );

describe("POST /api/tasks/[id]/confirm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({
      session: { user: { id: "poster_1" } },
      response: null,
    });
  });

  it("releases the payout for the Poster", async () => {
    const result = { ok: true, taskId: "task_1", releasedAt: "2026-12-06T00:00:00.000Z", alreadyReleased: false };
    confirmCompletionMock.mockResolvedValue(result);

    const response = await request();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: result });
    expect(confirmCompletionMock).toHaveBeenCalledWith({ posterId: "poster_1", taskId: "task_1" });
  });

  it("maps a non-Poster attempt to forbidden", async () => {
    confirmCompletionMock.mockResolvedValue({
      ok: false,
      code: "not_poster",
      reason: "Only the Poster can confirm completion.",
    });

    const response = await request();

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ code: "not_poster" });
  });

  it("maps an unsettled state to a conflict", async () => {
    confirmCompletionMock.mockResolvedValue({
      ok: false,
      code: "not_submitted",
      reason: "The Tasker has not submitted completion yet.",
    });

    expect((await request()).status).toBe(409);
  });
});
