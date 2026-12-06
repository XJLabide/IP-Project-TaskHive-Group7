import { describe, expect, it } from "vitest";
import { applicationSummaryLabel } from "./summary";

describe("application summary", () => {
  it("says when there are no applications", () => {
    expect(applicationSummaryLabel([])).toBe("No applications yet");
  });

  it("counts bids and reports the real range", () => {
    const label = applicationSummaryLabel([
      { kind: "bid", amountCents: 60000 },
      { kind: "bid", amountCents: 45000 },
    ]);

    expect(label).toContain("2 applications");
    expect(label).toContain("bids");
    expect(label).toContain("PHP 450");
    expect(label).toContain("PHP 600");
  });

  it("reports a single bid amount once", () => {
    const label = applicationSummaryLabel([{ kind: "bid", amountCents: 50000 }]);

    expect(label).toContain("1 application");
    expect(label).toContain("at PHP 500");
    expect(label).not.toContain("PHP 500 to");
  });

  it("counts fixed-price requests and mixed applications", () => {
    expect(
      applicationSummaryLabel([{ kind: "request", amountCents: null }]),
    ).toContain("fixed-price request");

    const mixed = applicationSummaryLabel([
      { kind: "bid", amountCents: 50000 },
      { kind: "request", amountCents: null },
    ]);

    expect(mixed).toContain("1 bid");
    expect(mixed).toContain("1 fixed-price request");
  });

  it("ignores missing or zero bid amounts", () => {
    const label = applicationSummaryLabel([
      { kind: "bid", amountCents: null },
      { kind: "bid", amountCents: 0 },
    ]);

    expect(label).not.toContain("PHP");
  });
});
