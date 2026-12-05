/** @vitest-environment jsdom */

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { VerificationCard } from "./verification-card";
import { demoViewers } from "@/lib/viewer/demo";

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
});

it("shows a selected JPG and clears the attachment and consent when removed", async () => {
  const onStartVerification = vi.fn();
  await act(async () => {
    root.render(<VerificationCard onStartVerification={onStartVerification} viewer={demoViewers.incomplete} />);
  });

  const fileInput = container.querySelector<HTMLInputElement>('input[type="file"]');
  const consentInput = container.querySelector<HTMLInputElement>('input[type="checkbox"]');
  if (!fileInput || !consentInput) throw new Error("Verification upload controls were not rendered.");

  const sampleJpg = new File(["synthetic test image"], "sample-id.jpg", { type: "image/jpeg" });
  Object.defineProperty(fileInput, "files", { configurable: true, value: [sampleJpg] });
  await act(async () => fileInput.dispatchEvent(new Event("change", { bubbles: true })));

  expect(container.textContent).toContain("sample-id.jpg");
  const removeButton = container.querySelector<HTMLButtonElement>('button[aria-label="Remove attached ID image"]');
  expect(removeButton).not.toBeNull();

  await act(async () => consentInput.click());
  expect(consentInput.checked).toBe(true);

  await act(async () => removeButton?.click());

  expect(container.querySelector('button[aria-label="Remove attached ID image"]')).toBeNull();
  expect(fileInput.value).toBe("");
  expect(consentInput.checked).toBe(false);
  expect(onStartVerification).not.toHaveBeenCalled();
});
