import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

/** Dashboard greeting, live status line, and the two marketplace entries. */
export function DashboardHeader({
  displayName,
  status,
  canPost,
}: {
  displayName: string | null;
  status: string;
  canPost: boolean;
}) {
  const firstName = displayName?.trim().split(" ")[0];

  return (
    <header className="flex flex-col gap-5 border-b border-zinc-200 pb-6 dark:border-zinc-800 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D19300] dark:text-[#FFD50D]">
          Dashboard
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
          Good to see you, {firstName ? (
            <span className="text-[#D19300] dark:text-[#FFD50D]">{firstName}</span>
          ) : "there"}.
        </h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">{status}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href={canPost ? "/tasks/new" : "/profile"}>
            {canPost ? (
              <>
                <Plus aria-hidden="true" className="h-4 w-4" />
                Post a task
              </>
            ) : (
              "Complete your profile"
            )}
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/tasks">
            Browse tasks
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </header>
  );
}
