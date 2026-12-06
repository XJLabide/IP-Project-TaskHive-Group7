import type { ReactNode } from "react";
import { CheckCircle2, CircleAlert, Info, TriangleAlert } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = {
  success: {
    box: "border-[#75D333]/40 bg-[#75D333]/10 text-[#2f6b12] dark:border-[#75D333]/25 dark:bg-[#75D333]/10 dark:text-[#75D333]",
    icon: CheckCircle2,
  },
  info: {
    box: "border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200",
    icon: Info,
  },
  warning: {
    box: "border-[#FFC800]/45 bg-[#FFD50D]/15 text-zinc-800 dark:border-[#FFC800]/30 dark:bg-[#FFC800]/10 dark:text-zinc-100",
    icon: TriangleAlert,
  },
  error: {
    box: "border-[#F04452]/35 bg-[#F04452]/10 text-[#a01a26] dark:border-[#F04452]/35 dark:bg-[#F04452]/10 dark:text-[#F04452]",
    icon: CircleAlert,
  },
} as const;

export type NoticeTone = keyof typeof tones;

/** One notice style for success, information, warnings, and errors. */
export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: NoticeTone;
  children: ReactNode;
  className?: string;
}) {
  const { box, icon: Icon } = tones[tone];

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm leading-6",
        box,
        className,
      )}
      role={tone === "error" ? "alert" : "status"}
    >
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
