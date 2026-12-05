import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { requireUserMock } = vi.hoisted(() => ({ requireUserMock: vi.fn() }));

vi.mock("@/lib/api/response", () => ({
  created: (data: unknown) => Response.json({ data }, { status: 201 }),
  requireUser: requireUserMock,
}));

import { POST } from "./route";

const request = () =>
  POST(new Request("https://example.test/api/uploads/signature", { method: "POST" }));

describe("POST /api/uploads/signature", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireUserMock.mockResolvedValue({ session: { user: { id: "user_1" } }, response: null });
    vi.stubEnv("CLOUDINARY_CLOUD_NAME", "taskhive-cloud");
    vi.stubEnv("CLOUDINARY_UPLOAD_PRESET", "taskhive_preset");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("scopes the upload folder to the signed-in user", async () => {
    const response = await request();

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      data: {
        cloudName: "taskhive-cloud",
        uploadPreset: "taskhive_preset",
        folder: "taskhive/user_1",
      },
    });
  });

  it("falls back to safe defaults when Cloudinary is not configured", async () => {
    delete process.env.CLOUDINARY_CLOUD_NAME;
    delete process.env.CLOUDINARY_UPLOAD_PRESET;

    const body = (await (await request()).json()) as {
      data: { cloudName: string; uploadPreset: string };
    };
    expect(body.data.cloudName).toBe("not_configured");
    expect(body.data.uploadPreset).toBe("taskhive_unsigned_demo");
  });

  it("rejects guests", async () => {
    const authResponse = Response.json({ error: "Authentication required" }, { status: 401 });
    requireUserMock.mockResolvedValue({ session: null, response: authResponse });

    expect(await request()).toBe(authResponse);
  });
});
