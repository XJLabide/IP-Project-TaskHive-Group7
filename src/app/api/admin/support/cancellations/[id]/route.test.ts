import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminMock, resolveMock } = vi.hoisted(() => ({
  requireAdminMock: vi.fn(),
  resolveMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  requireAdmin: requireAdminMock,
}));
vi.mock("@/lib/support/service", () => ({ resolveCancellation: resolveMock }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "case_1" }) };
const request = (body: unknown) =>
  POST(
    new Request("https://example.test/api/admin/support/cancellations/case_1", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    context,
  );

describe("POST /api/admin/support/cancellations/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ session: { user: { id: "admin_1" } }, response: null });
  });

  it("resolves a cancellation with a valid outcome", async () => {
    resolveMock.mockResolvedValue({ ok: true, caseId: "case_1" });

    const response = await request({ outcome: "FULL_REFUND", notes: "Tasker never started." });

    expect(response.status).toBe(200);
    expect(resolveMock).toHaveBeenCalledWith({
      adminId: "admin_1",
      caseId: "case_1",
      outcome: "FULL_REFUND",
      payoutCents: undefined,
      notes: "Tasker never started.",
    });
  });

  it("rejects an invalid outcome", async () => {
    const response = await request({ outcome: "HALF_REFUND" });

    expect(response.status).toBe(422);
    expect(resolveMock).not.toHaveBeenCalled();
  });

  it("returns the admin gate for a non-Admin", async () => {
    const gate = Response.json({ error: "Admin access required" }, { status: 403 });
    requireAdminMock.mockResolvedValue({ session: null, response: gate });

    expect(await request({ outcome: "FULL_PAYOUT" })).toBe(gate);
    expect(resolveMock).not.toHaveBeenCalled();
  });
});
