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
vi.mock("@/lib/support/service", () => ({ resolveDispute: resolveMock }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "dispute_1" }) };
const request = (body: unknown) =>
  POST(
    new Request("https://example.test/api/admin/support/disputes/dispute_1", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    context,
  );

describe("POST /api/admin/support/disputes/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ session: { user: { id: "admin_1" } }, response: null });
  });

  it("resolves a dispute with a partial payout", async () => {
    resolveMock.mockResolvedValue({ ok: true, caseId: "dispute_1" });

    const response = await request({ outcome: "PARTIAL_PAYOUT", payoutCents: 20000 });

    expect(response.status).toBe(200);
    expect(resolveMock).toHaveBeenCalledWith({
      adminId: "admin_1",
      caseId: "dispute_1",
      outcome: "PARTIAL_PAYOUT",
      payoutCents: 20000,
      notes: undefined,
    });
  });

  it("rejects an invalid outcome", async () => {
    expect((await request({ outcome: "NONE" })).status).toBe(422);
    expect(resolveMock).not.toHaveBeenCalled();
  });
});
