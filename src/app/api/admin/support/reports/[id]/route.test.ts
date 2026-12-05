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
vi.mock("@/lib/support/service", () => ({ resolveReport: resolveMock }));

import { POST } from "./route";

const context = { params: Promise.resolve({ id: "report_1" }) };
const request = (body: unknown) =>
  POST(
    new Request("https://example.test/api/admin/support/reports/report_1", {
      method: "POST",
      body: JSON.stringify(body),
    }),
    context,
  );

describe("POST /api/admin/support/reports/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ session: { user: { id: "admin_1" } }, response: null });
  });

  it("resolves a report with a valid decision", async () => {
    resolveMock.mockResolvedValue({ ok: true, reportId: "report_1" });

    const response = await request({ decision: "warn", notes: "First warning." });

    expect(response.status).toBe(200);
    expect(resolveMock).toHaveBeenCalledWith({
      adminId: "admin_1",
      reportId: "report_1",
      decision: "warn",
      notes: "First warning.",
    });
  });

  it("rejects an invalid decision", async () => {
    expect((await request({ decision: "ban" })).status).toBe(422);
    expect(resolveMock).not.toHaveBeenCalled();
  });
});
