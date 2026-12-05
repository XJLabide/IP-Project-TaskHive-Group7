import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, reportChatMessageMock, notifyAdminsMock, createReportMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  reportChatMessageMock: vi.fn(),
  notifyAdminsMock: vi.fn(),
  createReportMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  created: (data: unknown) => Response.json({ data }, { status: 201 }),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  requireUser: requireUserMock,
}));
vi.mock("@/lib/chat/service", () => ({ reportChatMessage: reportChatMessageMock }));
vi.mock("@/lib/notifications", () => ({ notifyAdmins: notifyAdminsMock }));
vi.mock("@/lib/prisma", () => ({ prisma: { report: { create: createReportMock } } }));

import { POST } from "./route";

const request = (body: unknown) =>
  POST(new Request("https://example.test/api/reports", { method: "POST", body: JSON.stringify(body) }));

describe("POST /api/reports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "reporter_1" } }, response: null });
  });

  it("reports a chat message through the chat service", async () => {
    reportChatMessageMock.mockResolvedValue({ ok: true, report: { id: "report_1", status: "OPEN" } });

    const response = await request({ messageId: "msg_1", reason: "Abusive language in the thread" });

    expect(response.status).toBe(201);
    expect(reportChatMessageMock).toHaveBeenCalledWith("reporter_1", "msg_1", "Abusive language in the thread");
    expect(createReportMock).not.toHaveBeenCalled();
  });

  it("creates a direct report and notifies Admins", async () => {
    createReportMock.mockResolvedValue({ id: "report_2", status: "OPEN" });

    const response = await request({ reportedUserId: "user_2", reason: "Spamming every open task" });

    expect(response.status).toBe(201);
    expect(createReportMock).toHaveBeenCalledWith({
      data: {
        reporterId: "reporter_1",
        reportedUserId: "user_2",
        taskId: null,
        reason: "Spamming every open task",
      },
      select: { id: true, status: true },
    });
    expect(notifyAdminsMock).toHaveBeenCalled();
  });

  it("rejects an invalid payload", async () => {
    const response = await request({ reason: "x" });

    expect(response.status).toBe(422);
    expect(reportChatMessageMock).not.toHaveBeenCalled();
    expect(createReportMock).not.toHaveBeenCalled();
  });

  it("rejects guests", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request({ reason: "A valid report reason" })).toBe(authResponse);
  });
});
