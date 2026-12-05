import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, requireCapabilityMock, listMock, createBidMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  requireCapabilityMock: vi.fn(),
  listMock: vi.fn(),
  createBidMock: vi.fn(),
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
  createBid: createBidMock,
}));

import { GET, POST } from "./route";

const context = { params: Promise.resolve({ id: "task_1" }) };
const postRequest = (body: unknown) =>
  new Request("https://example.test/api/tasks/task_1/bids", {
    method: "POST",
    body: JSON.stringify(body),
  });

describe("task bids route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "tasker_1" } }, response: null });
    requireCapabilityMock.mockResolvedValue({ actor: { id: "tasker_1" }, response: null });
  });

  it("lists applications with the viewer's role", async () => {
    listMock.mockResolvedValue({ ok: true, role: "tasker", applications: [{ id: "bid_1" }] });

    const response = await GET(new Request("https://example.test/api/tasks/task_1/bids"), context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { taskId: "task_1", role: "tasker", applications: [{ id: "bid_1" }] },
    });
    expect(listMock).toHaveBeenCalledWith({ id: "tasker_1" }, "task_1");
  });

  it("rejects guests before listing applications", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await GET(new Request("https://example.test/api/tasks/task_1/bids"), context)).toBe(authResponse);
    expect(listMock).not.toHaveBeenCalled();
  });

  it("creates a bid", async () => {
    createBidMock.mockResolvedValue({ ok: true, application: { id: "bid_1" } });

    const response = await POST(postRequest({ amountCents: 45000, message: "I can do this today" }), context);

    expect(response.status).toBe(201);
    expect(createBidMock).toHaveBeenCalledWith({ id: "tasker_1" }, "task_1", {
      amountCents: 45000,
      message: "I can do this today",
    });
  });

  it("rejects an invalid bid payload", async () => {
    const response = await POST(postRequest({ amountCents: -5, message: "hi" }), context);

    expect(response.status).toBe(422);
    expect(createBidMock).not.toHaveBeenCalled();
  });

  it("maps a duplicate application failure", async () => {
    createBidMock.mockResolvedValue({ ok: false, code: "duplicate_application", reason: "You already applied." });

    const response = await POST(postRequest({ amountCents: 45000, message: "I can do this" }), context);

    expect(response.status).toBe(409);
    expect(await response.json()).toMatchObject({ code: "duplicate_application" });
  });
});
