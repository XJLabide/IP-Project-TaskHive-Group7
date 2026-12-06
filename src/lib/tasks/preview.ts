import type { TaskSummary } from "./types";
import { fromDateTimeLocal, type TaskFormValues } from "./ui";

/** The platform fee charged on top of the Poster's budget. */
export const platformFeeRate = 0.05;

const manilaFormatter = new Intl.DateTimeFormat("en-PH", {
  timeZone: "Asia/Manila",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** Reads the budget field, treating empty or invalid input as zero. */
export function budgetAmount(value: string): number {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

/** The 5% platform fee, rounded to centavos. */
export function platformFee(budget: number): number {
  if (!Number.isFinite(budget) || budget <= 0) return 0;
  return Math.round(budget * platformFeeRate * 100) / 100;
}

/**
 * Builds the card a Tasker would see from the values currently in the form.
 * The exact address and coordinates are deliberately dropped: they stay private
 * until payment succeeds on an active assignment, even in a preview.
 */
export function toPreviewTask(values: TaskFormValues): TaskSummary {
  return {
    id: "preview",
    status: "draft",
    poster: "You",
    applications: 0,
    title: values.title.trim(),
    description: values.description.trim(),
    category: values.category,
    fulfillmentMode: values.fulfillmentMode,
    hiringMode: values.hiringMode,
    budget: budgetAmount(values.budget),
    location:
      values.fulfillmentMode === "local"
        ? values.location.trim() || null
        : null,
    latitude: null,
    longitude: null,
    addressLine: null,
    deadline: fromDateTimeLocal(values.deadline) ?? "",
  };
}

export type DeadlineHint = {
  /** The absolute deadline, or the timezone reminder while the field is empty. */
  label: string;
  /** A relative note such as "Closes in 3 days." */
  note: string | null;
  tone: "muted" | "warning";
  /** True when the chosen instant is not in the future. */
  past: boolean;
};

function relativeDistance(milliseconds: number): string {
  const minutes = Math.round(milliseconds / 60_000);

  if (minutes < 1) return "Closes in less than a minute.";
  if (minutes < 60) return `Closes in ${minutes} min.`;

  const hours = Math.round(minutes / 60);
  if (hours < 24) return `Closes in ${hours} ${hours === 1 ? "hour" : "hours"}.`;

  const days = Math.round(hours / 24);
  if (days < 14) return `Closes in ${days} ${days === 1 ? "day" : "days"}.`;

  const weeks = Math.round(days / 7);
  return `Closes in ${weeks} weeks.`;
}

/**
 * Describes the deadline field in Philippines time. Pass `now` only after the
 * component has mounted so the server and client markup agree.
 */
export function deadlineHint(value: string, now: Date | null): DeadlineHint {
  const trimmed = value.trim();
  if (!trimmed) {
    return { label: "Philippines time (PHT)", note: null, tone: "muted", past: false };
  }

  const iso = fromDateTimeLocal(trimmed);
  const date = iso ? new Date(iso) : new Date(Number.NaN);
  if (Number.isNaN(date.getTime())) {
    return {
      label: "Philippines time (PHT)",
      note: "Enter a valid date and time.",
      tone: "warning",
      past: false,
    };
  }

  const label = `${manilaFormatter.format(date)} PHT`;

  if (!now) return { label, note: null, tone: "muted", past: false };

  const difference = date.getTime() - now.getTime();
  if (difference <= 0) {
    return {
      label,
      note: "This deadline has already passed.",
      tone: "warning",
      past: true,
    };
  }

  return { label, note: relativeDistance(difference), tone: "muted", past: false };
}
