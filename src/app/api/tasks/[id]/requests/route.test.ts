import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, requireCapabilityMock, listMock, createRequestMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  requireCapabilityMock: vi.fn(),
  listMock: vi.fn(),
  createRequestMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  created: (data: unknown) => Response.json({ data }, { status: 201 }),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  requireUser: requireUserMock,
  requireCapability: requireCapabilityMock,
}));
vi.mock("@/lib/applications/service", () => ({
  listApplicationsForTask: listMock,
  createRequest: createRequestMock,
}));

import { GET, POST } from "./route";

const context = { params: Promise.resolve({ id: "task_1" }) };
const postRequest = (body: unknown) =>
  new Request("https://example.test/api/tasks/task_1/requests", {
    method: "POST",
    body: JSON.stringify(body),
  });

describe("task requests route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "tasker_1" } }, response: null });
    requireCapabilityMock.mockResolvedValue({ actor: { id: "tasker_1" }, response: null });
  });

  it("lists fixed-price applications", async () => {
    listMock.mockResolvedValue({ ok: true, role: "poster", applications: [] });

    const response = await GET(new Request("https://example.test/api/tasks/task_1/requests"), context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { taskId: "task_1", role: "poster", applications: [] } });
  });

  it("creates a fixed-price request", async () => {
    createRequestMock.mockResolvedValue({ ok: true, application: { id: "request_1" } });

    const response = await POST(postRequest({ message: "I can start tomorrow." }), context);

    expect(response.status).toBe(201);
    expect(createRequestMock).toHaveBeenCalledWith({ id: "tasker_1" }, "task_1", {
      message: "I can start tomorrow.",
    });
  });

  it("rejects a non-string message", async () => {
    const response = await POST(postRequest({ message: 42 }), context);

    expect(response.status).toBe(422);
    expect(createRequestMock).not.toHaveBeenCalled();
  });

  it("maps a forbidden self-application", async () => {
    createRequestMock.mockResolvedValue({ ok: false, code: "own_task", reason: "You cannot apply to your own task." });

    expect((await POST(postRequest({}), context)).status).toBe(403);
  });
});
