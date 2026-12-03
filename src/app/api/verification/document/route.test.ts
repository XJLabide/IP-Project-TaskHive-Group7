import { beforeEach, expect, it, vi } from "vitest";

const {
  requireCapability,
  applyVerificationEvent,
  deleteVerificationDocument,
  isOwnedVerificationUploadPath,
  supabaseVerificationDocumentId,
  verifySupabaseVerificationUpload,
  findVerification,
} = vi.hoisted(() => ({
  requireCapability: vi.fn(),
  applyVerificationEvent: vi.fn(),
  deleteVerificationDocument: vi.fn(),
  isOwnedVerificationUploadPath: vi.fn(),
  supabaseVerificationDocumentId: vi.fn(),
  verifySupabaseVerificationUpload: vi.fn(),
  findVerification: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({ requireCapability }));
vi.mock("@/lib/prisma", () => ({ prisma: { taskerVerification: { findUnique: findVerification } } }));
vi.mock("@/lib/verification/service", () => ({ applyVerificationEvent }));
vi.mock("@/lib/verification/document", () => ({
  deleteVerificationDocument,
  isOwnedVerificationUploadPath,
  SupabaseStorageNotConfiguredError: class extends Error {},
  supabaseVerificationDocumentId,
  verifySupabaseVerificationUpload,
}));

import { DELETE, POST } from "./route";

const path = "tasker_1/123e4567-e89b-12d3-a456-426614174000.jpg";
const document = {
  publicId: `supabase:${path}`,
  format: "jpg",
  uploadedAt: new Date("2026-01-01T00:00:00.000Z"),
};

function request(method: string, body: unknown) {
  return new Request("https://taskhive.example/api/verification/document", {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  requireCapability.mockResolvedValue({ actor: { id: "tasker_1" }, response: null });
  isOwnedVerificationUploadPath.mockReturnValue(true);
  supabaseVerificationDocumentId.mockImplementation((objectPath: string) => `supabase:${objectPath}`);
  verifySupabaseVerificationUpload.mockResolvedValue(document);
  applyVerificationEvent.mockResolvedValue({ ok: true, state: { status: "pending" } });
  findVerification.mockResolvedValue(null);
});

it("records the verified Supabase upload after consent", async () => {
  const response = await POST(request("POST", { consent: true, path }));

  expect(response.status).toBe(202);
  expect(verifySupabaseVerificationUpload).toHaveBeenCalledWith("tasker_1", path);
  expect(applyVerificationEvent).toHaveBeenCalledWith(
    "tasker_1",
    { type: "submitted" },
    { document: expect.objectContaining({ publicId: document.publicId, format: "jpg", consentedAt: expect.any(Date) }) },
  );
});

it("does not create a verification record when the stored image is invalid", async () => {
  verifySupabaseVerificationUpload.mockResolvedValue(null);

  const response = await POST(request("POST", { consent: true, path }));

  expect(response.status).toBe(415);
  expect(applyVerificationEvent).not.toHaveBeenCalled();
});

it("removes an unsubmitted upload owned by the signed-in user", async () => {
  const response = await DELETE(request("DELETE", { path }));

  expect(response.status).toBe(200);
  expect(deleteVerificationDocument).toHaveBeenCalledWith(document.publicId);
});

it("does not remove an object already attached to a verification record", async () => {
  findVerification.mockResolvedValue({ idDocumentPublicId: document.publicId });

  const response = await DELETE(request("DELETE", { path }));

  expect(response.status).toBe(409);
  expect(deleteVerificationDocument).not.toHaveBeenCalled();
});
