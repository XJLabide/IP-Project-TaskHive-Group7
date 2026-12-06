import type { ApplicationKind } from "./rules";

export type ApplicationSummaryInput = {
  kind: ApplicationKind;
  amountCents: number | null;
};

function compactMoney(cents: number): string {
  const amount = cents / 100;
  return `PHP ${amount.toLocaleString("en-PH", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * One-line summary of the loaded applications, so the Poster can see the
 * count and the bid range before reading each card. Uses only real data.
 */
export function applicationSummaryLabel(
  applications: readonly ApplicationSummaryInput[],
): string {
  const total = applications.length;
  if (total === 0) return "No applications yet";

  const bids = applications.filter((application) => application.kind === "bid");
  const requests = applications.filter((application) => application.kind === "request");
  const parts = [`${total} application${total === 1 ? "" : "s"}`];

  if (bids.length === total) parts.push("bids");
  else if (requests.length === total) {
    parts.push(`fixed-price request${total === 1 ? "" : "s"}`);
  } else {
    const kinds: string[] = [];
    if (bids.length > 0) kinds.push(`${bids.length} bid${bids.length === 1 ? "" : "s"}`);
    if (requests.length > 0) {
      kinds.push(
        `${requests.length} fixed-price request${requests.length === 1 ? "" : "s"}`,
      );
    }
    parts.push(kinds.join(", "));
  }

  const amounts = bids
    .map((bid) => bid.amountCents)
    .filter((amount): amount is number => amount !== null && amount > 0);

  if (amounts.length > 0) {
    const lowest = Math.min(...amounts);
    const highest = Math.max(...amounts);
    parts.push(
      lowest === highest
        ? `at ${compactMoney(lowest)}`
        : `${compactMoney(lowest)} to ${compactMoney(highest)}`,
    );
  }

  return parts.join(" · ");
}

/**
 * The span of the Tasker's own bids, for the tracker summary. Returns null when
 * they have not placed a bid with a real amount yet.
 */
export function bidRangeLabel(
  applications: readonly ApplicationSummaryInput[],
): string | null {
  const amounts = applications
    .filter((application) => application.kind === "bid")
    .map((application) => application.amountCents)
    .filter((amount): amount is number => amount !== null && amount > 0);

  if (amounts.length === 0) return null;

  const lowest = Math.min(...amounts);
  const highest = Math.max(...amounts);
  return lowest === highest
    ? compactMoney(lowest)
    : `${compactMoney(lowest)} – ${compactMoney(highest)}`;
}
