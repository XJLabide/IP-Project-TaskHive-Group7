import { beforeEach, expect, it, vi } from "vitest";

const { requireCapability, createSignedVerificationUpload } = vi.hoisted(() => ({
  requireCapability: vi.fn(),
  createSignedVerificationUpload: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({ requireCapability }));
vi.mock("@/lib/verification/document", () => ({
  createSignedVerificationUpload,
  SupabaseStorageNotConfiguredError: class extends Error {},
}));

import { POST } from "./route";

function request(body: unknown) {
  return new Request("https://taskhive.example/api/verification/document/upload-url", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  requireCapability.mockResolvedValue({ actor: { id: "tasker_1" }, response: null });
  createSignedVerificationUpload.mockResolvedValue({ path: "tasker_1/123e4567-e89b-12d3-a456-426614174000.jpg", token: "short-lived-token", contentType: "image/jpeg" });
});

it("creates a signed upload for a consented JPG within the size cap", async () => {
  const response = await POST(request({ consent: true, contentType: "image/jpg", size: 1024 }));

  expect(response.status).toBe(200);
  expect(createSignedVerificationUpload).toHaveBeenCalledWith("tasker_1", "image/jpeg");
  expect(await response.json()).toMatchObject({ data: { contentType: "image/jpeg", token: "short-lived-token" } });
});

it("rejects missing consent, unsupported formats, and oversized files before signing", async () => {
  expect((await POST(request({ contentType: "image/jpeg", size: 1024 }))).status).toBe(422);
  expect((await POST(request({ consent: true, contentType: "image/gif", size: 1024 }))).status).toBe(415);
  expect((await POST(request({ consent: true, contentType: "image/jpeg", size: 8 * 1024 * 1024 + 1 }))).status).toBe(413);
  expect(createSignedVerificationUpload).not.toHaveBeenCalled();
});
