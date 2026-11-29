import { describe, expect, it } from "vitest";
import { isPreviewSurface } from "./demo";

describe("preview identity boundary", () => {
  it("allows demo identities only on the dedicated development preview page", () => {
    expect(isPreviewSurface("/preview", "development")).toBe(true);
    expect(isPreviewSurface("/dashboard", "development")).toBe(false);
    expect(isPreviewSurface("/preview/", "development")).toBe(false);
    expect(isPreviewSurface("/preview", "production")).toBe(false);
  });
});
