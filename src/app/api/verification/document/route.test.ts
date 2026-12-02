import { beforeEach, expect, it, vi } from "vitest";

const { requireCapability, applyVerificationEvent, uploadVerificationDocument, deleteVerificationDocument } = vi.hoisted(() => ({
  requireCapability: vi.fn(),
  applyVerificationEvent: vi.fn(),
  uploadVerificationDocument: vi.fn(),
  deleteVerificationDocument: vi.fn(),
}));

vi.mock("@/lib/api/response", () => ({ requireCapability }));
vi.mock("@/lib/verification/service", () => ({ applyVerificationEvent }));
vi.mock("@/lib/verification/document", () => ({ uploadVerificationDocument, deleteVerificationDocument }));

import { POST } from "./route";

beforeEach(() => {
  vi.clearAllMocks();
  requireCapability.mockResolvedValue({ actor: { id: "tasker_1" }, response: null });
  uploadVerificationDocument.mockResolvedValue({
    publicId: "taskhive/verification/tasker_1/id",
    format: "jpg",
    uploadedAt: new Date("2026-01-01T00:00:00.000Z"),
  });
  applyVerificationEvent.mockResolvedValue({ ok: true, state: { status: "pending" } });
});

it("accepts JPEG signature bytes when the browser reports image/jpg", async () => {
  const jpegBytes = Uint8Array.of(0xff, 0xd8, 0xff);
  const file = new File([jpegBytes], "id.jpg", { type: "image/jpg" });
  const form = new FormData();
  form.set("document", file);
  form.set("consent", "true");

  const response = await POST(new Request("https://taskhive.example/api/verification/document", {
    method: "POST",
    body: form,
  }));

  expect(response.status).toBe(202);
  expect(uploadVerificationDocument).toHaveBeenCalledWith("tasker_1", Buffer.from(jpegBytes));
  expect(applyVerificationEvent).toHaveBeenCalledWith(
    "tasker_1",
    { type: "submitted" },
    { document: expect.objectContaining({ format: "jpg", publicId: "taskhive/verification/tasker_1/id" }) },
  );
});

it("rejects files that do not have an allowed image signature", async () => {
  const file = new File([Uint8Array.of(0x00, 0x01, 0x02)], "id.jpg", { type: "image/jpeg" });
  const form = new FormData();
  form.set("document", file);
  form.set("consent", "true");

  const response = await POST(new Request("https://taskhive.example/api/verification/document", {
    method: "POST",
    body: form,
  }));

  expect(response.status).toBe(415);
  expect(uploadVerificationDocument).not.toHaveBeenCalled();
  expect(deleteVerificationDocument).not.toHaveBeenCalled();
});
