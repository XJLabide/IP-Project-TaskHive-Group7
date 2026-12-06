import type { ApplicationKind, ApplicationStatus } from "./rules";
import { applicationStatusLabel } from "./demo";

/** Shared badge styling for application status. */
export function applicationStatusClass(status: ApplicationStatus): string {
  if (status === "accepted") {
    return "border-[#75D333]/40 bg-[#75D333]/15 text-[#2f6b12] dark:text-[#75D333]";
  }
  if (status === "submitted") {
    return "border-[#FFC800]/40 bg-[#FFD50D]/20 text-zinc-700 dark:bg-[#FFC800]/15 dark:text-zinc-200";
  }
  return "border-zinc-300 bg-zinc-100 text-zinc-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300";
}

export { applicationStatusLabel };

export function applicationKindLabel(kind: ApplicationKind): string {
  return kind === "bid" ? "Bid" : "Fixed-price request";
}

/** Coarse status grouping used by the tracker filters and summary counts. */
export type ApplicationFilterId = "all" | "applied" | "selected" | "closed";

export const applicationFilterOptions: ReadonlyArray<{
  id: ApplicationFilterId;
  label: string;
}> = [
  { id: "all", label: "All" },
  { id: "applied", label: "Applied" },
  { id: "selected", label: "Selected" },
  { id: "closed", label: "Closed" },
];

/** An application that will never be considered for hiring again. */
export function isClosedApplicationStatus(status: ApplicationStatus): boolean {
  return status === "rejected" || status === "withdrawn" || status === "invalidated";
}

export function applicationMatchesFilter(
  status: ApplicationStatus,
  filter: ApplicationFilterId,
): boolean {
  if (filter === "all") return true;
  if (filter === "applied") return status === "submitted";
  if (filter === "selected") return status === "accepted";
  return isClosedApplicationStatus(status);
}

export type ApplicationCounts = {
  total: number;
  applied: number;
  selected: number;
  closed: number;
};

/** Counts backing the filter chips and the "3 applied · 1 selected" line. */
export function applicationCounts(
  applications: ReadonlyArray<{ status: ApplicationStatus }>,
): ApplicationCounts {
  return applications.reduce<ApplicationCounts>(
    (counts, application) => {
      counts.total += 1;
      if (application.status === "submitted") counts.applied += 1;
      else if (application.status === "accepted") counts.selected += 1;
      else counts.closed += 1;
      return counts;
    },
    { total: 0, applied: 0, selected: 0, closed: 0 },
  );
}

export function countForApplicationFilter(
  filter: ApplicationFilterId,
  counts: ApplicationCounts,
): number {
  if (filter === "all") return counts.total;
  if (filter === "applied") return counts.applied;
  if (filter === "selected") return counts.selected;
  return counts.closed;
}
