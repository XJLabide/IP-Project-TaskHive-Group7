import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, withdrawMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  withdrawMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  requireUser: requireUserMock,
}));
vi.mock("@/lib/applications/service", () => ({ withdrawApplication: withdrawMock }));

import { DELETE } from "./route";

const context = { params: Promise.resolve({ id: "app_1" }) };
const request = () =>
  DELETE(new Request("https://example.test/api/applications/app_1", { method: "DELETE" }), context);

describe("DELETE /api/applications/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "tasker_1" } }, response: null });
  });

  it("withdraws the application and keeps the record for history", async () => {
    withdrawMock.mockResolvedValue({ ok: true, status: "withdrawn" });

    const response = await request();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { id: "app_1", status: "withdrawn" } });
    expect(withdrawMock).toHaveBeenCalledWith("tasker_1", "app_1");
  });

  it("maps a missing application to 404", async () => {
    withdrawMock.mockResolvedValue({ ok: false, code: "not_found", reason: "Application not found." });

    expect((await request()).status).toBe(404);
  });

  it("rejects guests", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request()).toBe(authResponse);
    expect(withdrawMock).not.toHaveBeenCalled();
  });
});
