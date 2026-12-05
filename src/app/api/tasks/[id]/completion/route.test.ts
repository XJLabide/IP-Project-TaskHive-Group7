import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, getCompletionViewMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  getCompletionViewMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  requireUser: requireUserMock,
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
}));
vi.mock("@/lib/completion/service", () => ({
  getCompletionView: getCompletionViewMock,
}));

import { GET } from "./route";

const request = () =>
  GET(new Request("https://example.test/api/tasks/task_1/completion"), {
    params: Promise.resolve({ id: "task_1" }),
  });

describe("GET /api/tasks/[id]/completion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({
      session: { user: { id: "poster_1" } },
      response: null,
    });
  });

  it("returns the participant completion snapshot", async () => {
    const view = { taskId: "task_1", isPoster: true, isTasker: false, assignment: null };
    getCompletionViewMock.mockResolvedValue({ ok: true, view });

    const response = await request();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: view });
    expect(getCompletionViewMock).toHaveBeenCalledWith("poster_1", "task_1");
  });

  it("rejects guests before reading completion details", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request()).toBe(authResponse);
    expect(getCompletionViewMock).not.toHaveBeenCalled();
  });

  it("hides completion details from non-participants", async () => {
    getCompletionViewMock.mockResolvedValue({
      ok: false,
      code: "not_participant",
      reason: "Completion details are limited to the Poster and assigned Tasker.",
    });

    const response = await request();

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: "Completion details are limited to the Poster and assigned Tasker.",
      code: "not_participant",
    });
  });
});
