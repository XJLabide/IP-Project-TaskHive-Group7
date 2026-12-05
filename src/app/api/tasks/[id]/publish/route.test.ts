import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireCapabilityMock, updateTaskMock } = vi.hoisted(() => ({
  requireCapabilityMock: vi.fn(),
  updateTaskMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  requireCapability: requireCapabilityMock,
}));
vi.mock("@/lib/tasks/service", () => ({ updateTask: updateTaskMock }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "task_1" }) };
const request = () =>
  POST(new Request("https://example.test/api/tasks/task_1/publish", { method: "POST" }), context);

describe("POST /api/tasks/[id]/publish", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireCapabilityMock.mockResolvedValue({ actor: { id: "poster_1" }, response: null });
  });

  it("publishes a draft", async () => {
    updateTaskMock.mockResolvedValue({ ok: true, taskId: "task_1", status: "open" });

    const response = await request();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { id: "task_1", status: "open" } });
    expect(updateTaskMock).toHaveBeenCalledWith("task_1", "poster_1", {}, { publish: true });
  });

  it("returns the capability response when the Poster is not eligible", async () => {
    const gate = Response.json({ error: "Complete your basic profile first: name." }, { status: 403 });
    requireCapabilityMock.mockResolvedValue({ actor: null, response: gate });

    expect(await request()).toBe(gate);
    expect(updateTaskMock).not.toHaveBeenCalled();
  });

  it("maps an invalid lifecycle transition to 409", async () => {
    updateTaskMock.mockResolvedValue({
      ok: false,
      code: "invalid_transition",
      reason: "Only a draft can be published.",
    });

    expect((await request()).status).toBe(409);
  });
});
