import { Notice } from "@/components/ui/notice";
import type { TaskField } from "@/lib/tasks/validation";

export type ErrorItem = {
  field: TaskField;
  label: string;
  message: string;
};

/**
 * One place to see everything blocking a save. Each row moves focus to the
 * field it belongs to instead of leaving the Poster to hunt for it.
 */
export function ErrorSummary({
  items,
  onJump,
}: {
  items: ErrorItem[];
  onJump: (field: TaskField) => void;
}) {
  if (items.length === 0) return null;

  return (
    <Notice tone="error">
      <p className="font-semibold">
        {items.length === 1
          ? "One detail needs attention"
          : `${items.length} details need attention`}
      </p>
      <ul className="mt-1.5 grid gap-1">
        {items.map((item) => (
          <li key={item.field}>
            <button
              className="rounded text-left underline decoration-current/40 underline-offset-2 hover:decoration-current focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D]"
              onClick={() => onJump(item.field)}
              type="button"
            >
              {item.label}: {item.message}
            </button>
          </li>
        ))}
      </ul>
    </Notice>
  );
}
