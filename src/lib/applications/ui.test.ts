import { describe, expect, it } from "vitest";
import {
  applicationCounts,
  applicationMatchesFilter,
  countForApplicationFilter,
  type ApplicationCounts,
} from "./ui";
import type { ApplicationStatus } from "./rules";

const statuses: ApplicationStatus[] = [
  "submitted",
  "submitted",
  "accepted",
  "rejected",
  "withdrawn",
  "invalidated",
];

function countsFor(status: ApplicationStatus[]): ApplicationCounts {
  return applicationCounts(status.map((value) => ({ status: value })));
}

describe("application tracker grouping", () => {
  it("separates applied, selected, and closed applications", () => {
    expect(countsFor(statuses)).toEqual({
      total: 6,
      applied: 2,
      selected: 1,
      closed: 3,
    });
  });

  it("treats every non-hiring state as closed", () => {
    expect(applicationMatchesFilter("submitted", "applied")).toBe(true);
    expect(applicationMatchesFilter("accepted", "selected")).toBe(true);

    for (const status of ["rejected", "withdrawn", "invalidated"] as const) {
      expect(applicationMatchesFilter(status, "closed")).toBe(true);
      expect(applicationMatchesFilter(status, "applied")).toBe(false);
    }

    expect(applicationMatchesFilter("withdrawn", "all")).toBe(true);
  });

  it("reports the count each filter chip should show", () => {
    const counts = countsFor(statuses);

    expect(countForApplicationFilter("all", counts)).toBe(6);
    expect(countForApplicationFilter("applied", counts)).toBe(2);
    expect(countForApplicationFilter("selected", counts)).toBe(1);
    expect(countForApplicationFilter("closed", counts)).toBe(3);
  });

  it("starts from empty counts", () => {
    expect(applicationCounts([])).toEqual({
      total: 0,
      applied: 0,
      selected: 0,
      closed: 0,
    });
  });
});
