import { describe, expect, it } from "vitest";
import { deadlinePassed } from "./deadline";

describe("deadlinePassed", () => {
  const now = new Date("2026-12-06T00:00:00.000Z");

  it("is true for an earlier instant", () => {
    expect(deadlinePassed("2026-12-05T23:59:00.000Z", now)).toBe(true);
    expect(deadlinePassed(new Date("2026-11-01T09:00:00.000Z"), now)).toBe(true);
  });

  it("is true at the exact deadline", () => {
    expect(deadlinePassed(new Date("2026-12-06T00:00:00.000Z"), now)).toBe(true);
  });

  it("is false for a later instant", () => {
    expect(deadlinePassed("2026-12-06T00:01:00.000Z", now)).toBe(false);
  });

  it("treats a missing or unreadable deadline as not expired", () => {
    expect(deadlinePassed(null, now)).toBe(false);
    expect(deadlinePassed(undefined, now)).toBe(false);
    expect(deadlinePassed("", now)).toBe(false);
    expect(deadlinePassed("not-a-date", now)).toBe(false);
  });
});
