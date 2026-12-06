"use client";

import { useEffect, useState } from "react";
import { deadlineHint } from "@/lib/tasks/preview";
import { toDateTimeLocal } from "@/lib/tasks/ui";
import { cn } from "@/lib/utils";
import { FieldError } from "./field-error";
import { fieldClass, helpClass, invalidFieldClass } from "./field-styles";

export function DeadlineField({
  id,
  value,
  onChange,
  error,
  hintId,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hintId: string;
}) {
  // Start without a clock so the server and client render the same markup,
  // then keep the relative note fresh once the page is interactive.
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    // Defer the first clock read by a tick so the effect never sets state
    // synchronously, then keep the relative note fresh once a minute.
    const firstTick = window.setTimeout(() => setNow(new Date()), 0);
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => {
      window.clearTimeout(firstTick);
      window.clearInterval(timer);
    };
  }, []);

  const hint = deadlineHint(value, now);
  const invalid = Boolean(error) || hint.past;

  return (
    <label className="grid gap-2 text-sm font-semibold">
      Deadline
      <input
        aria-describedby={error ? "task-deadline-error" : hintId}
        aria-invalid={invalid || undefined}
        className={cn(fieldClass, invalid && invalidFieldClass)}
        id={id}
        // The value is Philippines time, so the minimum must be too.
        min={now ? toDateTimeLocal(now.toISOString()) : undefined}
        onChange={(event) => onChange(event.target.value)}
        type="datetime-local"
        value={value}
      />
      {error ? (
        <FieldError id="task-deadline-error" message={error} />
      ) : (
        <span className={helpClass} id={hintId}>
          <span
            className={cn(
              hint.past
                ? "font-medium text-[#a01a26] dark:text-[#F04452]"
                : hint.tone === "warning" &&
                    "font-medium text-[#9A6500] dark:text-[#FFD50D]",
            )}
          >
            {hint.label}
          </span>
          {hint.note ? ` · ${hint.note}` : null}
        </span>
      )}
    </label>
  );
}
