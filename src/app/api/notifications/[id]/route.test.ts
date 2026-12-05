import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, updateManyMock, findFirstMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  updateManyMock: vi.fn(),
  findFirstMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  requireUser: requireUserMock,
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { notification: { updateMany: updateManyMock, findFirst: findFirstMock } },
}));

import { PATCH } from "./route";

const context = { params: Promise.resolve({ id: "note_1" }) };
const request = () =>
  PATCH(new Request("https://example.test/api/notifications/note_1", { method: "PATCH" }), context);

describe("PATCH /api/notifications/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "user_1" } }, response: null });
  });

  it("marks an unread notification as read", async () => {
    updateManyMock.mockResolvedValue({ count: 1 });

    const response = await request();

    expect(response.status).toBe(200);
    const body = (await response.json()) as { data: { id: string; readAt: string } };
    expect(body.data.id).toBe("note_1");
    expect(typeof body.data.readAt).toBe("string");
    expect(findFirstMock).not.toHaveBeenCalled();
  });

  it("returns the existing read time for an already-read notification", async () => {
    const readAt = new Date("2026-12-01T00:00:00.000Z");
    updateManyMock.mockResolvedValue({ count: 0 });
    findFirstMock.mockResolvedValue({ readAt });

    const response = await request();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ data: { id: "note_1", readAt: readAt.toISOString() } });
  });

  it("returns 404 when the notification is not the user's", async () => {
    updateManyMock.mockResolvedValue({ count: 0 });
    findFirstMock.mockResolvedValue(null);

    expect((await request()).status).toBe(404);
  });

  it("rejects guests", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request()).toBe(authResponse);
    expect(updateManyMock).not.toHaveBeenCalled();
  });
});
