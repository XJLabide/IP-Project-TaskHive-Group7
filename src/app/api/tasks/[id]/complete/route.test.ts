import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, submitCompletionMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  submitCompletionMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  requireUser: requireUserMock,
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
}));
vi.mock("@/lib/completion/service", () => ({
  submitCompletion: submitCompletionMock,
}));

import { POST } from "./route";

const request = (body: unknown = {}) =>
  POST(
    new Request("https://example.test/api/tasks/task_1/complete", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ id: "task_1" }) },
  );

describe("POST /api/tasks/[id]/complete", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({
      session: { user: { id: "tasker_1" } },
      response: null,
    });
  });

  it("submits completion for the signed-in Tasker", async () => {
    const result = {
      ok: true,
      taskId: "task_1",
      autoReleaseAt: "2026-12-08T00:00:00.000Z",
      taskStatus: "awaiting_confirmation",
    };
    submitCompletionMock.mockResolvedValue(result);

    const response = await request({ note: "Cleaned the car", evidenceUrl: "https://example.test/proof.jpg" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: result });
    expect(submitCompletionMock).toHaveBeenCalledWith({
      taskerId: "tasker_1",
      taskId: "task_1",
      note: "Cleaned the car",
      evidenceUrl: "https://example.test/proof.jpg",
    });
  });

  it("maps missing evidence to a conflict", async () => {
    submitCompletionMock.mockResolvedValue({
      ok: false,
      code: "evidence_required",
      reason: "Add a completion note before submitting.",
    });

    const response = await request({});

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "evidence_required" });
  });

  it("returns the authentication response without calling the service", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request()).toBe(authResponse);
    expect(submitCompletionMock).not.toHaveBeenCalled();
  });
});
