import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, selectTaskerMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  selectTaskerMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  created: (data: unknown) => Response.json({ data }, { status: 201 }),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  requireUser: requireUserMock,
}));
vi.mock("@/lib/payments/service", () => ({ selectTasker: selectTaskerMock }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "task_1" }) };
const request = (body: unknown = {}) =>
  POST(
    new Request("https://example.test/api/tasks/task_1/hire", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    context,
  );

const holdExpiresAt = "2026-12-08T00:00:00.000Z";

describe("POST /api/tasks/[id]/hire", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "poster_1" } }, response: null });
  });

  it("starts the payment hold for the selected Tasker", async () => {
    selectTaskerMock.mockResolvedValue({
      ok: true,
      assignment: { id: "assign_1", taskId: "task_1", taskerId: "tasker_1", holdExpiresAt },
      taskStatus: "pending_payment",
    });

    const response = await request({ taskerId: "tasker_1" });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      data: {
        assignmentId: "assign_1",
        taskId: "task_1",
        taskerId: "tasker_1",
        taskStatus: "pending_payment",
        holdExpiresAt,
      },
    });
    expect(selectTaskerMock).toHaveBeenCalledWith({
      posterId: "poster_1",
      taskId: "task_1",
      taskerId: "tasker_1",
    });
  });

  it("requires a taskerId", async () => {
    const response = await request({});

    expect(response.status).toBe(422);
    expect(selectTaskerMock).not.toHaveBeenCalled();
  });

  it("maps a task that is no longer open to 409", async () => {
    selectTaskerMock.mockResolvedValue({
      ok: false,
      code: "task_not_open",
      reason: "This task is not open for hiring.",
    });

    expect((await request({ taskerId: "tasker_1" })).status).toBe(409);
  });

  it("rejects guests before selecting a Tasker", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request({ taskerId: "tasker_1" })).toBe(authResponse);
    expect(selectTaskerMock).not.toHaveBeenCalled();
  });
});
