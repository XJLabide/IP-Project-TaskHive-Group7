import { describe, expect, it } from "vitest";
import {
  budgetAmount,
  deadlineHint,
  platformFee,
  toPreviewTask,
} from "./preview";
import { emptyTaskForm, type TaskFormValues } from "./ui";

function values(overrides: Partial<TaskFormValues> = {}): TaskFormValues {
  return {
    ...emptyTaskForm("local"),
    title: "Assemble a bookshelf",
    description: "Two shelves, tools provided, roughly two hours of work.",
    budget: "450",
    deadline: "2026-12-20T18:00",
    location: "Barangay San Antonio",
    address: "12 Mabini Street, Pasig",
    latitude: 14.5764,
    longitude: 121.0851,
    ...overrides,
  };
}

describe("budgetAmount", () => {
  it("reads valid amounts and treats empty or invalid input as zero", () => {
    expect(budgetAmount("450")).toBe(450);
    expect(budgetAmount("450.75")).toBe(450.75);
    expect(budgetAmount("")).toBe(0);
    expect(budgetAmount("abc")).toBe(0);
    expect(budgetAmount("-20")).toBe(0);
  });
});

describe("platformFee", () => {
  it("rounds the 5% fee to centavos", () => {
    expect(platformFee(450)).toBe(22.5);
    expect(platformFee(123.45)).toBe(6.17);
    expect(platformFee(0.1)).toBe(0.01);
  });

  it("returns zero when no budget is set", () => {
    expect(platformFee(0)).toBe(0);
    expect(platformFee(Number.NaN)).toBe(0);
  });
});

describe("toPreviewTask", () => {
  it("maps form values onto the card shape", () => {
    const task = toPreviewTask(values());

    expect(task).toMatchObject({
      title: "Assemble a bookshelf",
      category: "Errands",
      fulfillmentMode: "local",
      hiringMode: "bidding",
      budget: 450,
      location: "Barangay San Antonio",
      poster: "You",
      applications: 0,
      status: "draft",
    });
  });

  it("never exposes the exact address or coordinates", () => {
    const task = toPreviewTask(values());

    expect(task.addressLine).toBeNull();
    expect(task.latitude).toBeNull();
    expect(task.longitude).toBeNull();
  });

  it("drops the service area for remote tasks", () => {
    const task = toPreviewTask(
      values({ fulfillmentMode: "remote", location: "Leftover text" }),
    );

    expect(task.location).toBeNull();
  });

  it("keeps an empty form honest instead of inventing values", () => {
    const task = toPreviewTask(emptyTaskForm());

    expect(task.title).toBe("");
    expect(task.description).toBe("");
    expect(task.budget).toBe(0);
    expect(task.deadline).toBe("");
  });

  it("converts the Philippines-time deadline to an instant", () => {
    const task = toPreviewTask(values({ deadline: "2026-12-20T18:00" }));

    expect(task.deadline).toBe("2026-12-20T10:00:00.000Z");
  });
});

describe("deadlineHint", () => {
  const now = new Date("2026-12-06T00:00:00.000Z");

  it("reminds the Poster about Philippines time while empty", () => {
    expect(deadlineHint("", now)).toEqual({
      label: "Philippines time (PHT)",
      note: null,
      tone: "muted",
      past: false,
    });
  });

  it("flags an unreadable date", () => {
    const hint = deadlineHint("not-a-date", now);

    expect(hint.note).toBe("Enter a valid date and time.");
    expect(hint.tone).toBe("warning");
    expect(hint.past).toBe(false);
  });

  it("formats a future deadline and its distance", () => {
    const hint = deadlineHint("2026-12-20T18:00", now);

    expect(hint.label).toBe("Dec 20, 6:00 PM PHT");
    expect(hint.note).toBe("Closes in 2 weeks.");
    expect(hint.tone).toBe("muted");
    expect(hint.past).toBe(false);
  });

  it("warns when the deadline already passed", () => {
    const hint = deadlineHint("2026-12-01T09:00", now);

    expect(hint.note).toBe("This deadline has already passed.");
    expect(hint.tone).toBe("warning");
    expect(hint.past).toBe(true);
  });

  it("omits the relative note until the client knows the time", () => {
    const hint = deadlineHint("2026-12-20T18:00", null);

    expect(hint.label).toBe("Dec 20, 6:00 PM PHT");
    expect(hint.note).toBeNull();
    expect(hint.past).toBe(false);
  });
});
