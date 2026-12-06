import { Check, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type ChoiceOption<Value extends string> = {
  value: Value;
  label: string;
  detail: string;
  icon?: LucideIcon;
};

/** Radio cards shared by the fulfillment and hiring choices. */
export function ChoiceGroup<Value extends string>({
  id,
  name,
  legend,
  value,
  options,
  onChange,
}: {
  /** Applied to the first input so error links can move focus here. */
  id: string;
  name: string;
  legend: string;
  value: Value;
  options: ReadonlyArray<ChoiceOption<Value>>;
  onChange: (value: Value) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{legend}</legend>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {options.map((option, index) => {
          const selected = option.value === value;
          const Icon = option.icon;

          return (
            <label
              className={cn(
                "relative flex cursor-pointer flex-col rounded-xl border p-4 transition-colors focus-within:ring-2 focus-within:ring-[#FFD50D]",
                selected
                  ? "border-[#FFC800] bg-[#FFD50D]/15 dark:bg-[#FFC800]/10"
                  : "border-zinc-200 hover:border-[#D19300] dark:border-zinc-700 dark:hover:border-[#FFD50D]",
              )}
              key={option.value}
            >
              <input
                checked={selected}
                className="sr-only"
                id={index === 0 ? id : undefined}
                name={name}
                onChange={() => onChange(option.value)}
                type="radio"
                value={option.value}
              />
              <span className="flex items-center gap-2 text-sm font-semibold">
                {Icon ? (
                  <Icon
                    aria-hidden="true"
                    className="h-4 w-4 text-[#D19300] dark:text-[#FFD50D]"
                  />
                ) : null}
                {option.label}
                {selected ? (
                  <Check
                    aria-hidden="true"
                    className="ml-auto h-4 w-4 text-[#7a5900] dark:text-[#FFD50D]"
                  />
                ) : null}
              </span>
              <span className="mt-1.5 block text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                {option.detail}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
