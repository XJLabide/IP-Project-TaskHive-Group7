import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminMock, setStatusMock } = vi.hoisted(() => ({
  requireAdminMock: vi.fn(),
  setStatusMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  requireAdmin: requireAdminMock,
}));
vi.mock("@/lib/support/service", () => ({ setUserStatus: setStatusMock }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "user_2" }) };
const request = (body: unknown) =>
  POST(
    new Request("https://example.test/api/admin/users/user_2/status", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    context,
  );

describe("POST /api/admin/users/[id]/status", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ session: { user: { id: "admin_1" } }, response: null });
  });

  it("suspends an account", async () => {
    setStatusMock.mockResolvedValue({ ok: true, userId: "user_2", status: "SUSPENDED" });

    const response = await request({ status: "SUSPENDED", notes: "Repeated abuse." });

    expect(response.status).toBe(200);
    expect(setStatusMock).toHaveBeenCalledWith({
      adminId: "admin_1",
      userId: "user_2",
      status: "SUSPENDED",
      notes: "Repeated abuse.",
    });
  });

  it("rejects an invalid status", async () => {
    expect((await request({ status: "BANNED" })).status).toBe(422);
    expect(setStatusMock).not.toHaveBeenCalled();
  });
});
