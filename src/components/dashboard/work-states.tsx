import Link from "next/link";
import { ArrowRight, ClipboardList, LockKeyhole, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

export function WorkLoading() {
  return (
    <div aria-busy="true" className="grid gap-6" role="status">
      <span className="sr-only">Loading your work…</span>
      <div
        aria-hidden="true"
        className="h-24 animate-pulse rounded-2xl border border-zinc-200 bg-white motion-reduce:animate-none dark:border-zinc-800 dark:bg-zinc-900"
      />
      <div
        aria-hidden="true"
        className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
      >
        <div className="grid gap-6">
          {[0, 1, 2].map((index) => (
            <div
              className="h-20 animate-pulse rounded-2xl border border-zinc-200 bg-white motion-reduce:animate-none dark:border-zinc-800 dark:bg-zinc-900"
              key={index}
            />
          ))}
        </div>
        <div className="h-56 animate-pulse rounded-2xl border border-zinc-200 bg-white motion-reduce:animate-none dark:border-zinc-800 dark:bg-zinc-900" />
      </div>
    </div>
  );
}

export function WorkError({ onRetry }: { onRetry?: () => void }) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F04452]/35 bg-[#F04452]/10 p-5 sm:p-6"
      role="alert"
    >
      <div>
        <p className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
          Your work could not load
        </p>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">
          Check your connection and try again. Nothing was deleted.
        </p>
      </div>
      <Button
        onClick={onRetry ?? (() => window.location.reload())}
        size="sm"
        type="button"
        variant="outline"
      >
        Try again
      </Button>
    </div>
  );
}

export function WorkSignedOut() {
  return (
    <div className="mx-auto grid max-w-xl justify-items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-6 text-center sm:p-8 dark:border-zinc-800 dark:bg-zinc-900">
      <span
        aria-hidden="true"
        className="grid h-12 w-12 place-items-center rounded-full bg-[#FFD50D]/20 text-[#9A6500] dark:bg-[#FFC800]/15 dark:text-[#FFD50D]"
      >
        <LockKeyhole className="h-5 w-5" />
      </span>
      <div>
        <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          Sign in to see your work
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-600 dark:text-zinc-300">
          Your tasks, offers, and assignments are private to your account.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/login">Sign in</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/tasks">Browse tasks</Link>
        </Button>
      </div>
    </div>
  );
}

export function WorkEmpty({ canPost }: { canPost: boolean }) {
  return (
    <div className="grid justify-items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-8 text-center sm:p-12 dark:border-zinc-800 dark:bg-zinc-900">
      <span
        aria-hidden="true"
        className="grid h-12 w-12 place-items-center rounded-full bg-[#FFD50D]/20 text-[#9A6500] dark:bg-[#FFC800]/15 dark:text-[#FFD50D]"
      >
        <ClipboardList className="h-5 w-5" />
      </span>
      <div>
        <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          Nothing here yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-600 dark:text-zinc-300">
          Tasks you post, offers you receive, and work in progress will show up
          here.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {canPost ? (
          <Button asChild>
            <Link href="/tasks/new">
              <Plus aria-hidden="true" className="h-4 w-4" />
              Post a task
            </Link>
          </Button>
        ) : null}
        <Button asChild variant={canPost ? "outline" : "default"}>
          <Link href="/tasks">
            Browse tasks
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Button>
      </div>
    </div>
  );
}
