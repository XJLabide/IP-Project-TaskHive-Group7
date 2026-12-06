import type { TaskLifecycleStatus } from "./lifecycle";

/** Who is reading the task page; the next step is written for them. */
export type ProgressAudience = "poster" | "tasker" | "guest";

/**
 * Phases of a task, named separately from the lifecycle status so the page
 * never calls one state two different things. The badge shows the status; the
 * track shows how far the task has moved through these phases.
 */
export type ProgressStage = {
  id: "posted" | "payment" | "work" | "review" | "paid";
  label: string;
};

export const progressStages: readonly ProgressStage[] = [
  { id: "posted", label: "Posted" },
  { id: "payment", label: "Payment" },
  { id: "work", label: "Work" },
  { id: "review", label: "Review" },
  { id: "paid", label: "Paid" },
] as const;

const stageByStatus: Partial<Record<TaskLifecycleStatus, number>> = {
  open: 0,
  pending_approval: 0,
  pending_payment: 1,
  assigned: 2,
  in_progress: 2,
  awaiting_confirmation: 3,
  completed: 4,
};

export type NextStep = { title: string; body: string };

/** What happens next, written for the person reading the page. */
export function nextStepFor(
  status: TaskLifecycleStatus,
  audience: ProgressAudience,
): NextStep {
  switch (status) {
    case "open":
    case "pending_approval":
      if (audience === "poster") {
        return {
          title: "Review applications",
          body: "Taskers can apply while the task is open. Choose one Tasker to continue to payment.",
        };
      }
      if (audience === "guest") {
        return {
          title: "Open for applications",
          body: "Sign in to send a bid or request. The Poster chooses one Tasker.",
        };
      }
      return {
        title: "Open for applications",
        body: "Send a bid or request while the task is open. The Poster chooses one Tasker.",
      };
    case "pending_payment":
      if (audience === "poster") {
        return {
          title: "Complete payment",
          body: "The selected Tasker is reserved for 24 hours while you complete payment.",
        };
      }
      if (audience === "guest") {
        return {
          title: "Payment in progress",
          body: "The Poster is completing payment for this task.",
        };
      }
      return {
        title: "Payment in progress",
        body: "The Poster is completing payment. You are reserved as the selected Tasker for 24 hours.",
      };
    case "assigned":
    case "in_progress":
      if (audience === "poster") {
        return {
          title: "Work in progress",
          body: "The Tasker is working on this task. Payout stays held until completion is confirmed.",
        };
      }
      if (audience === "guest") {
        return {
          title: "Work in progress",
          body: "The Tasker is working on this task.",
        };
      }
      return {
        title: "Work in progress",
        body: "Finish the work, then mark the task as finished with a note and any evidence.",
      };
    case "awaiting_confirmation":
      if (audience === "poster") {
        return {
          title: "Review the work",
          body: "Confirm the completion to release the payout, or open a dispute within 48 hours.",
        };
      }
      if (audience === "guest") {
        return {
          title: "Awaiting confirmation",
          body: "The Poster is reviewing the submitted work.",
        };
      }
      return {
        title: "Awaiting confirmation",
        body: "The Poster is reviewing your submission. Payout releases automatically after 48 hours if no dispute is opened.",
      };
    case "completed":
      return {
        title: "Completed",
        body: "The payout was released and both participants can leave a review.",
      };
    case "draft":
      return {
        title: "Draft",
        body: "Only you can see this draft. Publish it when the details are complete.",
      };
    case "cancelled":
      return {
        title: "Cancelled",
        body: "This task was cancelled. Its applications and history are kept.",
      };
    case "cancellation_review":
      return {
        title: "Cancellation under review",
        body: "Work and payout are paused until an Admin decides from the evidence.",
      };
    case "disputed":
      return {
        title: "Dispute under review",
        body: "The payout stays frozen while an Admin reviews the evidence.",
      };
  }
}

export type ProgressState =
  | {
      kind: "tracked";
      stageIndex: number;
      stage: ProgressStage;
      total: number;
    }
  | { kind: "exceptional"; label: string; body: string };

/** The progress track for a status, or the reason it left the track. */
export function taskProgress(status: TaskLifecycleStatus): ProgressState {
  const stageIndex = stageByStatus[status];

  if (stageIndex === undefined) {
    const step = nextStepFor(status, "guest");
    return { kind: "exceptional", label: step.title, body: step.body };
  }

  const stage = progressStages[stageIndex];
  if (!stage) {
    const step = nextStepFor(status, "guest");
    return { kind: "exceptional", label: step.title, body: step.body };
  }

  return {
    kind: "tracked",
    stageIndex,
    stage,
    total: progressStages.length,
  };
}
