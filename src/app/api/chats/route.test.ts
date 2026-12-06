import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, requireCapabilityMock, listChatsMock, openChatMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  requireCapabilityMock: vi.fn(),
  listChatsMock: vi.fn(),
  openChatMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  created: (data: unknown) => Response.json({ data }, { status: 201 }),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  requireUser: requireUserMock,
  requireCapability: requireCapabilityMock,
}));
vi.mock("@/lib/chat/service", () => ({
  listChats: listChatsMock,
  openTaskChat: openChatMock,
}));

import { GET, POST } from "./route";

const postRequest = (body: unknown) =>
  new Request("https://example.test/api/chats", { method: "POST", body: JSON.stringify(body) });

describe("chats route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "user_1" } }, response: null });
    requireCapabilityMock.mockResolvedValue({ actor: { id: "user_1" }, response: null });
  });

  it("lists every thread the user takes part in with their viewer role", async () => {
    listChatsMock.mockResolvedValue([
      { id: "chat_1", posterId: "user_1" },
      { id: "chat_2", posterId: "user_2" },
    ]);

    const response = await GET(new Request("https://example.test/api/chats"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: [
        { id: "chat_1", posterId: "user_1", viewerRole: "poster" },
        { id: "chat_2", posterId: "user_2", viewerRole: "tasker" },
      ],
    });
    expect(listChatsMock).toHaveBeenCalledWith("user_1");
  });

  it("opens or reuses a task-scoped thread", async () => {
    openChatMock.mockResolvedValue({ ok: true, chat: { id: "chat_1", taskId: "task_1" } });

    const response = await POST(postRequest({ taskId: "task_1" }));

    expect(response.status).toBe(201);
    expect(openChatMock).toHaveBeenCalledWith("user_1", "task_1");
  });

  it("rejects an invalid open-chat payload", async () => {
    const response = await POST(postRequest({}));

    expect(response.status).toBe(422);
    expect(openChatMock).not.toHaveBeenCalled();
  });

  it("returns the capability response for a guest", async () => {
    const gate = Response.json({ error: "Authentication required" }, { status: 401 });
    requireCapabilityMock.mockResolvedValue({ actor: null, response: gate });

    expect(await POST(postRequest({ taskId: "task_1" }))).toBe(gate);
    expect(openChatMock).not.toHaveBeenCalled();
  });
});
