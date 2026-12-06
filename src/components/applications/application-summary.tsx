import { Card, CardContent } from "@/components/ui/card";
import type { ApplicationCounts } from "@/lib/applications/ui";

const countRows: ReadonlyArray<{
  id: keyof Omit<ApplicationCounts, "total">;
  label: string;
}> = [
  { id: "applied", label: "Applied" },
  { id: "selected", label: "Selected" },
  { id: "closed", label: "Closed" },
];

export function ApplicationSummary({
  counts,
  bidRange,
}: {
  counts: ApplicationCounts;
  bidRange: string | null;
}) {
  return (
    <aside aria-label="Application summary" className="grid content-start gap-4">
      <Card>
        <CardContent className="grid gap-4 p-5">
          <h2 className="text-base font-semibold tracking-tight">Your applications</h2>

          <dl className="grid gap-2 text-sm">
            <div className="flex items-center justify-between gap-3 border-b border-zinc-200 pb-2 dark:border-zinc-800">
              <dt className="font-semibold text-zinc-950 dark:text-zinc-50">Total</dt>
              <dd className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {counts.total}
              </dd>
            </div>
            {countRows.map((row) => (
              <div className="flex items-center justify-between gap-3" key={row.id}>
                <dt className="text-zinc-600 dark:text-zinc-400">{row.label}</dt>
                <dd className="tabular-nums text-zinc-950 dark:text-zinc-50">
                  {counts[row.id]}
                </dd>
              </div>
            ))}
          </dl>

          {bidRange ? (
            <div className="border-t border-zinc-200 pt-3 dark:border-zinc-800">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Bid range</p>
              <p className="mt-0.5 text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                {bidRange}
              </p>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="grid gap-4 p-5">
          <h2 className="text-base font-semibold tracking-tight">How applications work</h2>
          <ol className="grid gap-3 text-sm">
            <li className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FFC800]/20 text-xs font-bold text-zinc-900 dark:text-[#FFD50D]"
              >
                1
              </span>
              <span>
                <strong className="font-medium">Apply once per task.</strong>{" "}
                <span className="text-zinc-600 dark:text-zinc-300">
                  Send a bid or a fixed-price request while the task is open.
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FFC800]/20 text-xs font-bold text-zinc-900 dark:text-[#FFD50D]"
              >
                2
              </span>
              <span>
                <strong className="font-medium">The Poster picks one Tasker.</strong>{" "}
                <span className="text-zinc-600 dark:text-zinc-300">
                  Other applications stay pending until they decide or the task closes.
                </span>
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FFC800]/20 text-xs font-bold text-zinc-900 dark:text-[#FFD50D]"
              >
                3
              </span>
              <span>
                <strong className="font-medium">Payment comes first.</strong>{" "}
                <span className="text-zinc-600 dark:text-zinc-300">
                  Work starts after the Poster pays. You can withdraw until hiring begins.
                </span>
              </span>
            </li>
          </ol>
        </CardContent>
      </Card>
    </aside>
  );
}
