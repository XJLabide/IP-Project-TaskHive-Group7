import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, listMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  listMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  requireUser: requireUserMock,
}));
vi.mock("@/lib/applications/service", () => ({ listApplicationsForTasker: listMock }));

import { GET } from "./route";

describe("GET /api/applications", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "tasker_1" } }, response: null });
  });

  it("lists the signed-in Tasker's applications", async () => {
    listMock.mockResolvedValue([{ id: "app_1", kind: "bid" }]);

    const response = await GET(new Request("https://example.test/api/applications"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: [{ id: "app_1", kind: "bid" }] });
    expect(listMock).toHaveBeenCalledWith("tasker_1");
  });

  it("rejects guests", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await GET(new Request("https://example.test/api/applications"))).toBe(authResponse);
    expect(listMock).not.toHaveBeenCalled();
  });
});
