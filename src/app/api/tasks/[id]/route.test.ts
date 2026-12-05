import { beforeEach, describe, expect, it, vi } from "vitest";

const { loadActorMock, getDetailMock, updateTaskMock, deleteTaskMock, requireCapabilityMock, refreshMayaMock } =
  vi.hoisted(() => ({
    loadActorMock: vi.fn(),
    getDetailMock: vi.fn(),
    updateTaskMock: vi.fn(),
    deleteTaskMock: vi.fn(),
    requireCapabilityMock: vi.fn(),
    refreshMayaMock: vi.fn(),
  }));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  problemWithCode: (error: string, status: number, code: string) =>
    Response.json({ error, code }, { status }),
  requireCapability: requireCapabilityMock,
}));
vi.mock("@/lib/auth/actor", () => ({ loadActorFromHeaders: loadActorMock }));
vi.mock("@/lib/prisma", () => ({ prisma: { task: { findUnique: vi.fn() } } }));
vi.mock("@/lib/payments/service", () => ({ refreshMayaSandboxPaymentStatus: refreshMayaMock }));
vi.mock("@/lib/tasks/discovery-service", () => ({ getPublicTaskDetail: getDetailMock }));
vi.mock("@/lib/tasks/service", () => ({ updateTask: updateTaskMock, deleteTask: deleteTaskMock }));

import { DELETE, GET, PATCH } from "./route";

const context = { params: Promise.resolve({ id: "task_1" }) };
const request = (body?: unknown) =>
  new Request("https://example.test/api/tasks/task_1", {
    method: body === undefined ? "GET" : "PATCH",
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

describe("task detail route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadActorMock.mockResolvedValue(null);
    getDetailMock.mockResolvedValue({ id: "task_1", title: "Clean the car" });
    requireCapabilityMock.mockResolvedValue({ actor: { id: "poster_1" }, response: null });
  });

  it("serves guests a public cache header", async () => {
    const response = await GET(request(), context);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("public, s-maxage=60, stale-while-revalidate=120");
    expect(getDetailMock).toHaveBeenCalledWith("task_1", null);
  });

  it("keeps participant detail private", async () => {
    loadActorMock.mockResolvedValue({ id: "poster_1" });

    const response = await GET(request(), context);

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(getDetailMock).toHaveBeenCalledWith("task_1", "poster_1");
  });

  it("returns 404 for a missing task", async () => {
    getDetailMock.mockResolvedValue(null);

    expect((await GET(request(), context)).status).toBe(404);
  });

  it("updates a task for its Poster", async () => {
    updateTaskMock.mockResolvedValue({ ok: true, taskId: "task_1", status: "open", clearedApplications: 2 });

    const response = await PATCH(request({ title: "New title" }), context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { id: "task_1", status: "open", clearedApplications: 2 },
    });
  });

  it("rejects an invalid update payload", async () => {
    const response = await PATCH(request({ budgetCents: "not-a-number" }), context);

    expect(response.status).toBe(422);
    expect(updateTaskMock).not.toHaveBeenCalled();
  });

  it("deletes a task for its Poster", async () => {
    deleteTaskMock.mockResolvedValue({ ok: true, taskId: "task_1" });

    const response = await DELETE(request(), context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { id: "task_1", deleted: true } });
  });
});
