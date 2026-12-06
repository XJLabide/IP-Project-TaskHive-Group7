import Link from "next/link";
import { CreditCard, Inbox, TriangleAlert } from "lucide-react";
import { WorkSection } from "./work-section";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AttentionEntry } from "@/lib/dashboard/work";

const toneTile: Record<AttentionEntry["tone"], string> = {
  pending:
    "bg-[#FFD50D]/25 text-[#9A6500] dark:bg-[#FFC800]/15 dark:text-[#FFD50D]",
  negative:
    "bg-[#F04452]/10 text-[#a01a26] dark:bg-[#F04452]/15 dark:text-[#F04452]",
};

/**
 * Everything that waits on the viewer, with its deadline and one action. The
 * warm surface matches the dashboard's attention panel.
 */
export function WorkAttention({ entries, headingOutside = false }: {
  entries: AttentionEntry[];
  headingOutside?: boolean;
}) {
  if (entries.length === 0) return null;

  const surfaceClass = "overflow-hidden rounded-2xl border border-amber-200/70 bg-[#FFFDF7] dark:border-amber-400/15 dark:bg-[#19170F]";
  const list = (
    <ul className={cn("divide-y divide-amber-200/50 dark:divide-amber-400/10", headingOutside && surfaceClass)}>
      {entries.map((entry) => {
        const Icon =
          entry.kind === "payment"
            ? entry.tone === "negative"
              ? TriangleAlert
              : CreditCard
            : Inbox;

        return (
          <li
            className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-6"
            key={entry.id}
          >
            <div className="flex min-w-0 items-start gap-3">
              <span
                aria-hidden="true"
                className={cn(
                  "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                  toneTile[entry.tone],
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <Link
                  className="block truncate text-sm font-semibold text-zinc-950 hover:text-[#9A6500] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-50 dark:hover:text-[#FFD50D]"
                  href={entry.href}
                >
                  {entry.title}
                </Link>
                <p className="mt-0.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {entry.meta}
                </p>
              </div>
            </div>
            <Button
              asChild
              className="self-end sm:self-auto"
              size="sm"
              variant={entry.kind === "payment" ? "default" : "outline"}
            >
              <Link href={entry.href}>{entry.actionLabel}</Link>
            </Button>
          </li>
        );
      })}
    </ul>
  );

  if (headingOutside) {
    return (
      <WorkSection count={entries.length} id="attention" title="Needs your attention">
        {list}
      </WorkSection>
    );
  }

  return (
    <section
      aria-labelledby="attention-title"
      className={surfaceClass}
      id="attention"
    >
      <div className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">
          <h2
            className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            id="attention-title"
          >
            Needs your attention
          </h2>
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-[#FFC800]/25 px-2 text-xs font-semibold tabular-nums text-zinc-800 dark:bg-[#FFC800]/15 dark:text-[#FFD50D]">
            {entries.length}
          </span>
        </div>
      </div>
      {list}
    </section>
  );
}
