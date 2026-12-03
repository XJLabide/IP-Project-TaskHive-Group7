/** @vitest-environment jsdom */

import { expect, it } from "vitest";
import { prepareIdImageForUpload } from "./prepare-id-image";

it("preserves an original image below the 8 MB bucket limit", () => {
  const file = new File([new Uint8Array(5 * 1024 * 1024)], "clear-id.jpg", { type: "image/jpeg" });

  expect(prepareIdImageForUpload(file)).toBe(file);
});

it("normalizes JPG files reported with the nonstandard image/jpg MIME type", async () => {
  const file = new File(["sample image"], "sample.jpg", { type: "image/jpg" });

  const prepared = prepareIdImageForUpload(file);

  expect(prepared.type).toBe("image/jpeg");
  expect(prepared.name).toBe(file.name);
  expect(await prepared.text()).toBe(await file.text());
});

it("rejects source images larger than the 8 MB bucket limit", () => {
  const file = new File([new Uint8Array(8 * 1024 * 1024 + 1)], "id.jpg", { type: "image/jpeg" });

  expect(() => prepareIdImageForUpload(file)).toThrow("ID image must be 8 MB or smaller.");
});
