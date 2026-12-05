import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireCapabilityMock, cancelTaskMock } = vi.hoisted(() => ({
  requireCapabilityMock: vi.fn(),
  cancelTaskMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  requireCapability: requireCapabilityMock,
}));
vi.mock("@/lib/tasks/service", () => ({ cancelTask: cancelTaskMock }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "task_1" }) };
const request = () =>
  POST(new Request("https://example.test/api/tasks/task_1/cancel", { method: "POST" }), context);

describe("POST /api/tasks/[id]/cancel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireCapabilityMock.mockResolvedValue({ actor: { id: "poster_1" }, response: null });
  });

  it("cancels an open task and keeps its history", async () => {
    cancelTaskMock.mockResolvedValue({ ok: true, taskId: "task_1", status: "cancelled" });

    const response = await request();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { id: "task_1", status: "cancelled" } });
    expect(cancelTaskMock).toHaveBeenCalledWith("task_1", "poster_1");
  });

  it("returns the capability response for a guest", async () => {
    const gate = Response.json({ error: "Sign in to take part in the marketplace." }, { status: 401 });
    requireCapabilityMock.mockResolvedValue({ actor: null, response: gate });

    expect(await request()).toBe(gate);
    expect(cancelTaskMock).not.toHaveBeenCalled();
  });

  it("maps a missing task to 404", async () => {
    cancelTaskMock.mockResolvedValue({ ok: false, code: "not_found", reason: "Task not found." });

    expect((await request()).status).toBe(404);
  });
});
