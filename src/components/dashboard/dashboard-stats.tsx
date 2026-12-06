import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type DashboardStat = {
  id: string;
  label: string;
  value: string;
  detail: string;
  href: string;
  icon: LucideIcon;
  /** Amber icon tile when the number needs the viewer. */
  emphasis?: boolean;
};

/** The four honest, role-aware numbers at the top of the dashboard. */
export function DashboardStats({ stats }: { stats: DashboardStat[] }) {
  return (
    <section aria-label="Dashboard summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map(({ id, label, value, detail, href, icon: Icon, emphasis = false }) => (
        <Link
          className="group rounded-2xl border border-zinc-200 bg-white p-4 transition-colors hover:border-[#D19300] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-[#FFD50D] sm:p-5"
          href={href}
          key={id}
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-semibold uppercase leading-4 tracking-[0.08em] text-zinc-500 dark:text-zinc-400">
              {label}
            </p>
            <span
              aria-hidden="true"
              className={cn(
                "grid h-8 w-8 shrink-0 place-items-center rounded-xl",
                emphasis
                  ? "bg-[#FFD50D]/25 text-[#7a5900] dark:bg-[#FFC800]/15 dark:text-[#FFD50D]"
                  : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400",
              )}
            >
              <Icon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 truncate text-2xl font-bold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50 sm:text-3xl">
            {value}
          </p>
          <p className="mt-1 text-xs leading-5 text-zinc-500 dark:text-zinc-400">{detail}</p>
        </Link>
      ))}
    </section>
  );
}
