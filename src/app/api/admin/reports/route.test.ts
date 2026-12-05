import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireAdminMock, listMock } = vi.hoisted(() => ({
  requireAdminMock: vi.fn(),
  listMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  requireAdmin: requireAdminMock,
}));
vi.mock("@/lib/reports/service", () => ({ listReportedMessages: listMock }));

import { GET } from "./route";

describe("GET /api/admin/reports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminMock.mockResolvedValue({ session: { user: { id: "admin_1" } }, response: null });
  });

  it("returns the reported-message queue for an Admin", async () => {
    listMock.mockResolvedValue([{ id: "report_1" }]);

    const response = await GET(new Request("https://example.test/api/admin/reports"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [{ id: "report_1" }] });
    expect(listMock).toHaveBeenCalled();
  });

  it("returns the admin gate for everyone else", async () => {
    const gate = Response.json({ error: "Admin access required" }, { status: 403 });
    requireAdminMock.mockResolvedValue({ session: null, response: gate });

    expect(await GET(new Request("https://example.test/api/admin/reports"))).toBe(gate);
    expect(listMock).not.toHaveBeenCalled();
  });
});
