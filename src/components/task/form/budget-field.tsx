"use client";

import { budgetAmount, platformFee } from "@/lib/tasks/preview";
import { cn } from "@/lib/utils";
import { FieldError } from "./field-error";
import { helpClass, invalidFieldClass } from "./field-styles";

/** Budget or price input with the platform fee shown next to it. */
export function BudgetField({
  id,
  label,
  value,
  onChange,
  error,
  helpId,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  helpId: string;
}) {
  const fee = platformFee(budgetAmount(value));

  return (
    <label className="grid gap-2 text-sm font-semibold">
      {label}
      <span
        className={cn(
          "flex items-stretch overflow-hidden rounded-xl border bg-white focus-within:ring-2 focus-within:ring-[#FFC800]/25 dark:bg-zinc-900",
          error
            ? invalidFieldClass
            : "border-zinc-200 focus-within:border-[#D19300] dark:border-zinc-700 dark:focus-within:border-[#FFD50D]",
        )}
      >
        <span
          aria-hidden="true"
          className="grid place-items-center border-r border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-400"
        >
          PHP
        </span>
        <input
          aria-describedby={error ? "task-budget-error" : helpId}
          aria-invalid={error ? true : undefined}
          className="h-11 w-full min-w-0 bg-transparent px-3 text-sm font-normal outline-none placeholder:text-zinc-400"
          id={id}
          inputMode="decimal"
          min="0"
          onChange={(event) => onChange(event.target.value)}
          placeholder="450"
          step="0.01"
          type="number"
          value={value}
        />
      </span>
      {error ? (
        <FieldError id="task-budget-error" message={error} />
      ) : (
        <span className={helpClass} id={helpId}>
          Platform fee (5%) · PHP {fee.toFixed(2)}
        </span>
      )}
    </label>
  );
}
