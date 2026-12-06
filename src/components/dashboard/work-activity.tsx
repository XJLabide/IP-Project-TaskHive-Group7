import Link from "next/link";
import { CreditCard, Inbox, MessageSquare, UserCheck } from "lucide-react";
import { formatChatTime } from "@/lib/chat/demo";
import type { DashboardActivity } from "@/lib/dashboard/data";
import { activityLabel } from "@/lib/dashboard/work";
import { cn } from "@/lib/utils";

function ActivityIcon({ kind }: { kind: DashboardActivity["kind"] }) {
  if (kind === "tasker_selected") return <UserCheck className="h-3.5 w-3.5" />;
  if (kind === "payment_completed") return <CreditCard className="h-3.5 w-3.5" />;
  if (kind === "message") return <MessageSquare className="h-3.5 w-3.5" />;
  return <Inbox className="h-3.5 w-3.5" />;
}

/** A quiet rail of recent marketplace events, without sentence-length rows. */
export function WorkActivity({
  items,
  className,
}: {
  items: DashboardActivity[];
  className?: string;
}) {
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="activity-title"
      className={cn(
        "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900",
        className,
      )}
    >
      <h2
        className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
        id="activity-title"
      >
        Recent activity
      </h2>
      <ul className="mt-2 grid grid-cols-1 gap-1">
        {items.slice(0, 6).map((item) => (
          <li key={item.id}>
            <Link
              className="-mx-2 flex items-start gap-3 rounded-lg p-2 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:hover:bg-zinc-800/50"
              href={item.href}
            >
              <span
                aria-hidden="true"
                className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
              >
                <ActivityIcon kind={item.kind} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium leading-5 text-zinc-900 dark:text-zinc-100">
                  {activityLabel(item)}
                </span>
                <span className="mt-0.5 block wrap-anywhere text-xs text-zinc-500 dark:text-zinc-400">
                  {item.taskTitle} · {formatChatTime(item.createdAt)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
