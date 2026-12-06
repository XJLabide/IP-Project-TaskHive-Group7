import { describe, expect, it } from "vitest";
import { nextStepFor, progressStages, taskProgress } from "./progress";

describe("task progress", () => {
  it("maps lifecycle statuses onto the five-step track", () => {
    expect(taskProgress("open")).toMatchObject({ kind: "tracked", stageIndex: 0 });
    expect(taskProgress("pending_approval")).toMatchObject({ kind: "tracked", stageIndex: 0 });
    expect(taskProgress("pending_payment")).toMatchObject({ kind: "tracked", stageIndex: 1 });
    expect(taskProgress("assigned")).toMatchObject({ kind: "tracked", stageIndex: 2 });
    expect(taskProgress("in_progress")).toMatchObject({ kind: "tracked", stageIndex: 2 });
    expect(taskProgress("awaiting_confirmation")).toMatchObject({ kind: "tracked", stageIndex: 3 });
    expect(taskProgress("completed")).toMatchObject({ kind: "tracked", stageIndex: 4 });
  });

  it("keeps the phase names short and distinct from status labels", () => {
    expect(progressStages.map((stage) => stage.label)).toEqual([
      "Posted",
      "Payment",
      "Work",
      "Review",
      "Paid",
    ]);
  });

  it("treats states outside the track as exceptional", () => {
    for (const status of ["draft", "cancelled", "disputed", "cancellation_review"] as const) {
      expect(taskProgress(status).kind).toBe("exceptional");
    }
  });

  it("writes the next step for the person reading the page", () => {
    expect(nextStepFor("open", "poster").title).toBe("Review applications");
    expect(nextStepFor("open", "guest").body).toContain("Sign in");
    expect(nextStepFor("open", "tasker").body).not.toContain("Sign in");
    expect(nextStepFor("awaiting_confirmation", "poster").title).toBe("Review the work");
    expect(nextStepFor("awaiting_confirmation", "tasker").body).toContain("automatically");
    expect(nextStepFor("assigned", "tasker").body).toContain("mark the task as finished");
  });

  it("explains exceptional states without naming them twice", () => {
    expect(nextStepFor("disputed", "poster")).toEqual(nextStepFor("disputed", "tasker"));
    expect(taskProgress("cancelled")).toMatchObject({
      kind: "exceptional",
      label: "Cancelled",
    });
  });
});
