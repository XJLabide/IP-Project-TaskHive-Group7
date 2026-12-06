"use client";

import { useId } from "react";
import { platformFee } from "@/lib/tasks/preview";
import type { HiringMode } from "@/lib/tasks/policy";

export function PaymentEstimate({
  budget,
  hiringMode,
}: {
  budget: number;
  hiringMode: HiringMode;
}) {
  const headingId = useId();
  const fee = platformFee(budget);

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <h2 className="text-sm font-semibold" id={headingId}>
        Payment estimate
      </h2>
      <div className="mt-4 grid gap-3 text-sm">
        <p className="flex justify-between gap-3 text-zinc-500 dark:text-zinc-400">
          <span>{hiringMode === "bidding" ? "Task budget" : "Task price"}</span>
          <strong className="tabular-nums text-zinc-950 dark:text-zinc-100">
            PHP {budget.toFixed(2)}
          </strong>
        </p>
        <p className="flex justify-between gap-3 text-zinc-500 dark:text-zinc-400">
          <span>Platform fee (5%)</span>
          <strong className="tabular-nums text-zinc-950 dark:text-zinc-100">
            PHP {fee.toFixed(2)}
          </strong>
        </p>
        <p className="flex justify-between gap-3 border-t border-zinc-100 pt-3 font-semibold dark:border-zinc-800">
          <span>Estimate</span>
          <span className="tabular-nums">PHP {(budget + fee).toFixed(2)}</span>
        </p>
      </div>
      <p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
        Publishing does not charge you. Payment happens after you choose a
        Tasker.
      </p>
    </section>
  );
}
