import Link from "next/link";
import { Wallet } from "lucide-react";
import { RailCard } from "./rail-card";
import { formatMoney } from "@/lib/dashboard/ui";
import type { ViewerStats } from "@/lib/dashboard/dashboard-view";

type MoneyRow = { label: string; value: string; detail: string };

/** Role-aware money picture: what is due out, held, or expected in. */
export function MoneyCard({ stats }: { stats: ViewerStats }) {
  const rows: MoneyRow[] = [];

  if (stats.paymentsAttention > 0) {
    rows.push({
      label: "Payments due",
      value: String(stats.paymentsAttention),
      detail:
        stats.paymentsDue > 0
          ? `${stats.paymentsDue} ready to pay`
          : "Expired holds to review",
    });
  }
  if (stats.posterEscrowCents > 0) {
    rows.push({
      label: "In escrow",
      value: formatMoney(stats.posterEscrowCents),
      detail: `${stats.posterAssignments} paid ${
        stats.posterAssignments === 1 ? "assignment" : "assignments"
      }`,
    });
  }
  if (stats.expectedPayoutCents > 0) {
    rows.push({
      label: "Expected payout",
      value: formatMoney(stats.expectedPayoutCents),
      detail: `${stats.taskerAssignments} active ${
        stats.taskerAssignments === 1 ? "assignment" : "assignments"
      }`,
    });
  }

  return (
    <RailCard
      action={
        <Link
          className="text-xs font-semibold text-zinc-600 underline-offset-4 hover:text-[#D19300] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-300 dark:hover:text-[#FFD50D]"
          href="/checkout"
        >
          Open
        </Link>
      }
      icon={Wallet}
      id="money"
      title="Money"
    >
      {rows.length === 0 ? (
        <p className="px-5 py-4 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
          Payments and payouts appear once work starts.
        </p>
      ) : (
        <dl className="grid gap-3 px-5 py-4 text-sm">
          {rows.map((row) => (
            <div className="flex items-start justify-between gap-3" key={row.label}>
              <div className="min-w-0">
                <dt className="font-medium text-zinc-800 dark:text-zinc-200">{row.label}</dt>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{row.detail}</p>
              </div>
              <dd className="shrink-0 font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
    </RailCard>
  );
}
