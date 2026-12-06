"use client";

import Image from "next/image";
import { Check } from "lucide-react";
import { categoryPhoto } from "@/lib/tasks/category-art";
import type { LaunchCategory } from "@/lib/tasks/policy";
import { cn } from "@/lib/utils";
import { FieldError } from "./field-error";

/** Category tiles using the same photography as the Browse cards. */
export function CategoryPicker({
  id,
  categories,
  value,
  onChange,
  error,
}: {
  /** Applied to the first input so error links can move focus here. */
  id: string;
  categories: readonly LaunchCategory[];
  value: string;
  onChange: (label: string) => void;
  error?: string;
}) {
  const errorId = "task-category-error";

  return (
    <fieldset aria-describedby={error ? errorId : undefined} aria-invalid={error ? true : undefined}>
      <legend className="text-sm font-semibold">Category</legend>
      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {categories.map((category, index) => {
          const selected = category.label === value;

          return (
            <label
              className={cn(
                "group relative flex h-24 cursor-pointer items-end overflow-hidden rounded-xl border transition-shadow focus-within:ring-2 focus-within:ring-[#FFD50D] focus-within:ring-offset-2 focus-within:ring-offset-white dark:focus-within:ring-offset-zinc-900",
                selected
                  ? "border-transparent ring-2 ring-[#FFC800] ring-offset-2 ring-offset-white dark:ring-offset-zinc-900"
                  : "border-zinc-200 dark:border-zinc-700",
              )}
              key={category.slug}
            >
              <Image
                alt=""
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                fill
                sizes="(min-width: 640px) 28vw, 44vw"
                src={categoryPhoto(category.slug)}
              />
              <span
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/5"
              />
              <input
                checked={selected}
                className="sr-only"
                id={index === 0 ? id : undefined}
                name="category"
                onChange={() => onChange(category.label)}
                type="radio"
                value={category.label}
              />
              <span className="relative flex w-full items-center gap-1.5 px-3 pb-2.5 text-sm font-semibold text-white">
                {category.label}
                {selected ? (
                  <Check aria-hidden="true" className="h-4 w-4 text-[#FFD50D]" />
                ) : null}
              </span>
            </label>
          );
        })}
      </div>
      <p className="mt-2 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
        Only launch-approved categories are available. High-risk work is
        excluded.
      </p>
      {error ? <FieldError id={errorId} message={error} /> : null}
    </fieldset>
  );
}
