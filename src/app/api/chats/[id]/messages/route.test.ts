import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, requireCapabilityMock, getMessagesMock, postMessageMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  requireCapabilityMock: vi.fn(),
  getMessagesMock: vi.fn(),
  postMessageMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  created: (data: unknown) => Response.json({ data }, { status: 201 }),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  requireUser: requireUserMock,
  requireCapability: requireCapabilityMock,
}));
vi.mock("@/lib/chat/service", () => ({
  getChatMessages: getMessagesMock,
  postChatMessage: postMessageMock,
}));

import { GET, POST } from "./route";

const context = { params: Promise.resolve({ id: "chat_1" }) };
const postRequest = (body: unknown) =>
  new Request("https://example.test/api/chats/chat_1/messages", {
    method: "POST",
    body: JSON.stringify(body),
  });

describe("chat messages route", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "user_1" } }, response: null });
    requireCapabilityMock.mockResolvedValue({ actor: { id: "user_1" }, response: null });
  });

  it("reads a thread for a participant", async () => {
    getMessagesMock.mockResolvedValue({
      ok: true,
      chat: { id: "chat_1" },
      canPost: true,
      messages: [{ id: "msg_1", body: "Hello" }],
    });

    const response = await GET(new Request("https://example.test/api/chats/chat_1/messages"), context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      data: { chat: { id: "chat_1" }, canPost: true, messages: [{ id: "msg_1", body: "Hello" }] },
    });
    expect(getMessagesMock).toHaveBeenCalledWith("user_1", "chat_1");
  });

  it("posts a message", async () => {
    postMessageMock.mockResolvedValue({ ok: true, message: { id: "msg_2" } });

    const response = await POST(postRequest({ body: "Sounds good" }), context);

    expect(response.status).toBe(201);
    expect(postMessageMock).toHaveBeenCalledWith("user_1", "chat_1", "Sounds good");
  });

  it("rejects an empty message", async () => {
    const response = await POST(postRequest({ body: "   " }), context);

    expect(response.status).toBe(422);
    expect(postMessageMock).not.toHaveBeenCalled();
  });

  it("maps a forbidden thread to 403", async () => {
    getMessagesMock.mockResolvedValue({ ok: false, code: "not_participant", reason: "Only participants can read this thread." });

    expect((await GET(new Request("https://example.test/api/chats/chat_1/messages"), context)).status).toBe(403);
  });
});
