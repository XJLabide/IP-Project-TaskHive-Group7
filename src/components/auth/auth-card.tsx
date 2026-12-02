import Link from "next/link";
import { TaskHiveBrand } from "@/components/layout/taskhive-brand";

/** Centered card used by the account-recovery and email-verification flows. */
export function AuthCard({
  title,
  description,
  children,
  backHref = "/login",
  backLabel = "Back to sign in",
  showBackLink = true,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
  backHref?: string;
  backLabel?: string;
  showBackLink?: boolean;
}) {
  return (
    <main className="grid min-h-dvh place-items-center bg-zinc-100 px-4 py-10 dark:bg-zinc-950">
      <div className="w-full max-w-md">
        <TaskHiveBrand className="text-xl text-zinc-950 dark:text-zinc-50" iconClassName="h-8 w-8" />

        <div className="mt-6 rounded-xl border border-zinc-200 bg-white p-8 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <h1 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
            {title}
          </h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{description}</p>
          <div className="mt-6">{children}</div>
        </div>

        {showBackLink ? (
          <p className="mt-4 text-center text-sm text-zinc-600 dark:text-zinc-400">
            <Link
              className="font-semibold text-zinc-950 underline underline-offset-4 dark:text-zinc-100"
              href={backHref}
            >
              {backLabel}
            </Link>
          </p>
        ) : null}
      </div>
    </main>
  );
}
