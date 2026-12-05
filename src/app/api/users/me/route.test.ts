import { beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock, loadActorMock, userUpdateMock, profileUpsertMock } = vi.hoisted(() => ({
  requireUserMock: vi.fn(),
  loadActorMock: vi.fn(),
  userUpdateMock: vi.fn(),
  profileUpsertMock: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({
  ok: (data: unknown, init?: ResponseInit) => Response.json({ data }, init),
  problem: (error: string, status = 400) => Response.json({ error }, { status }),
  requireUser: requireUserMock,
}));
vi.mock("@/lib/auth/actor", () => ({ loadActorById: loadActorMock }));
vi.mock("@/lib/prisma", () => ({
  prisma: { user: { update: userUpdateMock }, profile: { upsert: profileUpsertMock } },
}));

import { GET, PATCH } from "./route";

const actor = {
  id: "user_1",
  signedIn: true,
  name: "Ana Reyes",
  emailVerified: true,
  ageAttested: true,
  isAdmin: false,
};

const patchRequest = (body: unknown) =>
  new Request("https://example.test/api/users/me", { method: "PATCH", body: JSON.stringify(body) });

describe("/api/users/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({
      session: { user: { id: "user_1", email: "ana@example.test" } },
      response: null,
    });
    loadActorMock.mockResolvedValue(actor);
    userUpdateMock.mockResolvedValue({});
    profileUpsertMock.mockResolvedValue({});
  });

  it("returns the viewer snapshot and gates", async () => {
    const response = await GET(new Request("https://example.test/api/users/me"));

    expect(response.status).toBe(200);
    const body = (await response.json()) as {
      data: { gates: { canPost: boolean; canApply: boolean }; viewer: { signedIn: boolean } };
    };
    expect(body.data.gates).toEqual({ canPost: true, canApply: true });
    expect(body.data.viewer.signedIn).toBe(true);
  });

  it("updates the basic profile", async () => {
    const response = await PATCH(patchRequest({ name: "Ana R." }));

    expect(response.status).toBe(200);
    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: "user_1" },
      data: { name: "Ana R." },
    });
    expect(loadActorMock).toHaveBeenCalledWith("user_1");
  });

  it("rejects an invalid profile payload", async () => {
    const response = await PATCH(patchRequest({ name: "A" }));

    expect(response.status).toBe(422);
    expect(userUpdateMock).not.toHaveBeenCalled();
  });

  it("rejects guests", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await GET(new Request("https://example.test/api/users/me"))).toBe(authResponse);
  });
});
