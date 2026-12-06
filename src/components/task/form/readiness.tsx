"use client";

import { useId } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { TaskFormValues } from "@/lib/tasks/ui";
import { taskFormErrors } from "@/lib/tasks/ui";

type ReadinessItem = { label: string; fields: string[] };

/**
 * Live publish-readiness list. It reuses the publish validator so the checklist
 * cannot drift from what the server will accept.
 */
export function Readiness({ values }: { values: TaskFormValues }) {
  const headingId = useId();
  const errors = taskFormErrors(values, { publish: true });
  const budgetLabel = values.hiringMode === "bidding" ? "Budget" : "Price";

  const checks: ReadinessItem[] = [
    { label: "Title", fields: ["title"] },
    { label: "Description", fields: ["description"] },
    { label: "Category", fields: ["category"] },
    { label: budgetLabel, fields: ["budgetCents"] },
    { label: "Deadline", fields: ["deadline"] },
    ...(values.fulfillmentMode === "local"
      ? [{ label: "Service area", fields: ["locationLabel", "latitude", "addressLine"] }]
      : []),
  ];

  const done = checks.filter((check) =>
    check.fields.every((field) => !errors[field as keyof typeof errors]),
  ).length;
  const total = checks.length;

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold" id={headingId}>
          Publishing checklist
        </h2>
        <span className="text-xs font-semibold tabular-nums text-zinc-500 dark:text-zinc-400">
          {done} of {total}
        </span>
      </div>

      <div
        aria-label="Publish readiness"
        aria-valuemax={total}
        aria-valuemin={0}
        aria-valuenow={done}
        className="mt-3 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800"
        role="progressbar"
      >
        <div
          className="h-full rounded-full bg-[#FFC800] transition-[width] duration-300"
          style={{ width: `${(done / total) * 100}%` }}
        />
      </div>

      <ul className="mt-4 grid gap-2 text-sm">
        {checks.map((check) => {
          const ready = check.fields.every(
            (field) => !errors[field as keyof typeof errors],
          );

          return (
            <li className="flex items-center gap-2" key={check.label}>
              <span
                aria-hidden="true"
                className={cn(
                  "grid h-4 w-4 shrink-0 place-items-center rounded-full",
                  ready
                    ? "bg-[#75D333]/20 text-[#2f6b12] dark:text-[#75D333]"
                    : "border border-zinc-300 dark:border-zinc-600",
                )}
              >
                {ready ? <Check className="h-3 w-3" /> : null}
              </span>
              <span
                className={cn(
                  ready
                    ? "text-zinc-700 dark:text-zinc-300"
                    : "text-zinc-500 dark:text-zinc-400",
                )}
              >
                {check.label}
              </span>
              <span className="sr-only">{ready ? "ready" : "needs attention"}</span>
            </li>
          );
        })}
      </ul>

      <p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
        {done === total
          ? "Everything needed to publish is set."
          : "You can save a draft at any time."}
      </p>
    </section>
  );
}
