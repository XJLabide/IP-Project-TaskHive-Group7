import Link from "next/link";
import { ArrowRight, Check, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ViewerSnapshot } from "@/lib/viewer/presentation";

type SetupStep = {
  label: string;
  complete: boolean;
  href: string;
  action: string;
};

/** First-run account setup, with clear gates for posting and applying. */
export function GettingStarted({ viewer }: { viewer: ViewerSnapshot }) {
  const missing = new Set(viewer.missingProfileFields);
  const basicSteps: SetupStep[] = [
    { label: "Add your name", complete: !missing.has("name"), href: "/profile#contact-details", action: "Add name" },
    { label: "Verify your email", complete: viewer.emailVerified, href: "/verify-email", action: "Verify email" },
    { label: "Confirm you’re 18 or older", complete: !missing.has("18+ attestation"), href: "/profile#age-attestation", action: "Confirm age" },
  ];
  const completedCount = basicSteps.filter((step) => step.complete).length;
  if (completedCount === basicSteps.length) return null;

  return (
    <section
      aria-labelledby="getting-started-title"
      className="rounded-2xl border border-amber-200/70 bg-[#FFFDF7] p-5 dark:border-amber-400/15 dark:bg-[#19170F] sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#9A6500] dark:text-[#FFD50D]">
            Getting started
          </p>
          <h2
            className="mt-1 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            id="getting-started-title"
          >
            Set up your TaskHive account
          </h2>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
            {completedCount} of {basicSteps.length} steps complete for posting and applying.
          </p>
        </div>
        <Button asChild size="sm" variant="outline">
          <Link href="/profile">
            View profile
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Button>
      </div>

      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {basicSteps.map((step) => (
          <li
            className="flex min-w-0 items-center gap-3 rounded-xl border border-amber-200/60 bg-white/70 p-3 dark:border-amber-400/10 dark:bg-zinc-900/40"
            key={step.label}
          >
            <span
              aria-hidden="true"
              className={
                step.complete
                  ? "grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#75D333]/20 text-[#2f6b12] dark:text-[#75D333]"
                  : "grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[#FFC800]/20 text-[#7a5900] dark:bg-[#FFC800]/15 dark:text-[#FFD50D]"
              }
            >
              {step.complete ? <Check className="h-4 w-4" /> : <Circle className="h-3.5 w-3.5" />}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{step.label}</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {step.complete ? "Complete" : "Needed"}
              </p>
            </div>
            {!step.complete ? (
              <Link
                className="shrink-0 text-xs font-semibold text-[#9A6500] underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-[#FFD50D]"
                href={step.href}
              >
                {step.action}
              </Link>
            ) : null}
          </li>
        ))}
      </ul>

      <p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
        Complete your name, verified email, and 18+ confirmation to post and apply for tasks.
      </p>
    </section>
  );
}
