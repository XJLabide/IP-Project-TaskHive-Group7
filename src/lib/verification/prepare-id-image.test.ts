/** @vitest-environment jsdom */

import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { prepareIdImageForUpload } from "./prepare-id-image";

const canvasContext = {
  fillStyle: "#fff",
  imageSmoothingQuality: "high",
  fillRect: vi.fn(),
  drawImage: vi.fn(),
} as unknown as CanvasRenderingContext2D;

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => canvasContext);
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
    callback(new Blob([Uint8Array.of(0xff, 0xd8, 0xff)], { type: "image/jpeg" }));
  });
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({
    width: 3200,
    height: 2400,
    close: vi.fn(),
  }));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("passes through images that fit below the production function limit", async () => {
  const file = new File(["small image"], "id.jpg", { type: "image/jpeg" });

  await expect(prepareIdImageForUpload(file)).resolves.toBe(file);
  expect(createImageBitmap).not.toHaveBeenCalled();
});

it("optimizes larger images into a JPEG below the function body limit", async () => {
  const file = new File([new Uint8Array(5 * 1024 * 1024)], "id.png", { type: "image/png" });

  const prepared = await prepareIdImageForUpload(file);

  expect(prepared.name).toBe("id.jpg");
  expect(prepared.type).toBe("image/jpeg");
  expect(prepared.size).toBeLessThanOrEqual(4 * 1024 * 1024);
  expect(createImageBitmap).toHaveBeenCalledWith(file);
  expect(canvasContext.drawImage).toHaveBeenCalled();
});

it("rejects source images larger than the advertised 8 MB limit", async () => {
  const file = new File([new Uint8Array(8 * 1024 * 1024 + 1)], "id.jpg", { type: "image/jpeg" });

  await expect(prepareIdImageForUpload(file)).rejects.toThrow("ID image must be 8 MB or smaller.");
  expect(createImageBitmap).not.toHaveBeenCalled();
});
