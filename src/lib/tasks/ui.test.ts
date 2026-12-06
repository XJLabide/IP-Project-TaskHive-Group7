import { describe, expect, it } from "vitest";
import {
  budgetToCents,
  formatTaskDeadline,
  fromDateTimeLocal,
  materialEditNotice,
  taskFormErrors,
  taskToFields,
  toDateTimeLocal,
  toTaskFields,
  toTaskFormValues,
} from "./ui";

const taskSource = {
  title: "Pick up groceries",
  description: "Buy groceries and deliver them nearby.",
  category: "Delivery",
  fulfillmentMode: "local" as const,
  hiringMode: "bidding" as const,
  budget: 450,
  location: "Community Market",
  addressLine: "1234 Rizal Street, Sampaloc, Manila",
  latitude: 14.603,
  longitude: 120.994,
  deadline: "2026-11-01T09:00:00.000Z",
};

describe("task UI helpers", () => {
  it("converts peso input to cents", () => {
    expect(budgetToCents("450")).toBe(45000);
    expect(budgetToCents("450.50")).toBe(45050);
    expect(budgetToCents("")).toBe(0);
    expect(Number.isNaN(budgetToCents("not a number"))).toBe(true);
  });

  it("formats deadlines in Manila time", () => {
    expect(formatTaskDeadline("2026-11-01T09:00:00.000Z")).toBe("Nov 1, 2026, 5:00 PM");
    expect(formatTaskDeadline("2026-01-05T00:30:00.000Z")).toBe("Jan 5, 2026, 8:30 AM");
    expect(formatTaskDeadline("not-a-date")).toBe("No deadline");
  });

  it("round-trips a Manila datetime-local value", () => {
    expect(toDateTimeLocal("2026-11-01T09:00:00.000Z")).toBe("2026-11-01T17:00");
    expect(fromDateTimeLocal("2026-11-01T17:00")).toBe("2026-11-01T09:00:00.000Z");
    expect(fromDateTimeLocal("")).toBeNull();
  });

  it("maps a form to domain fields and drops a remote location", () => {
    const fields = toTaskFields({
      ...toTaskFormValues(taskSource),
      fulfillmentMode: "remote",
      location: "Somewhere",
    });

    expect(fields.budgetCents).toBe(45000);
    expect(fields.locationLabel).toBeNull();
    expect(fields.addressLine).toBeNull();
    expect(fields.latitude).toBeNull();
    expect(fields.longitude).toBeNull();
    expect(fields.deadline).toBe("2026-11-01T09:00:00.000Z");
  });

  it("lets an incomplete draft save but blocks publishing it", () => {
    const empty = {
      ...toTaskFormValues(taskSource),
      title: "",
      description: "",
      budget: "",
      category: "",
      location: "",
    };
    // The fixture deadline is in the past; pin the clock before it so this test
    // stays about completeness rather than the past-deadline rule.
    const now = new Date("2026-10-01T00:00:00.000Z");

    expect(taskFormErrors(empty, { publish: false, now })).toEqual({});
    expect(taskFormErrors(empty, { publish: true, now }).title).toBeDefined();
  });

  it("rejects a deadline that already passed, even for a draft", () => {
    const values = { ...toTaskFormValues(taskSource), deadline: "2026-11-01T17:00" };
    const now = new Date("2026-12-06T00:00:00.000Z");

    expect(taskFormErrors(values, { publish: false, now }).deadline).toBe(
      "Choose a deadline in the future.",
    );
  });

  it("accepts a deadline later today", () => {
    const values = { ...toTaskFormValues(taskSource), deadline: "2026-12-06T23:30" };
    const now = new Date("2026-12-06T00:00:00.000Z");

    expect(taskFormErrors(values, { publish: true, now }).deadline).toBeUndefined();
  });

  it("describes the applications a material edit resets", () => {
    const values = { ...toTaskFormValues(taskSource), budget: "500" };
    const notice = materialEditNotice(taskSource, values, 2);

    expect(notice?.fields).toEqual(["budgetCents"]);
    expect(notice?.message).toContain("the price");
    expect(notice?.message).toContain("2 pending applications");
    expect(notice?.message).toContain("those Taskers will be notified");
  });

  it("does not warn when nothing material changed or nobody applied", () => {
    const values = { ...toTaskFormValues(taskSource), category: "Cleaning" };

    expect(materialEditNotice(taskSource, values, 2)).toBeNull();
    expect(
      materialEditNotice(taskSource, { ...values, budget: "500" }, 0),
    ).toBeNull();
  });

  it("converts a UI task back to domain fields", () => {
    const fields = taskToFields(taskSource);

    expect(fields.budgetCents).toBe(45000);
    expect(fields.locationLabel).toBe("Community Market");
    expect(fields.addressLine).toBe("1234 Rizal Street, Sampaloc, Manila");
    expect(fields.latitude).toBe(14.603);
    expect(fields.longitude).toBe(120.994);
  });
});
