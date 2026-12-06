"use client";

import Link from "next/link";
import { ArrowRight, FileText, LockKeyhole, RotateCw, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";

export function ApplicationsLoading() {
  return (
    <div aria-busy="true" className="grid gap-4" role="status">
      <span className="sr-only">Loading your applications…</span>
      <div aria-hidden="true" className="flex flex-wrap gap-2">
        {[0, 1, 2, 3].map((chip) => (
          <span
            className="h-7 w-20 animate-pulse rounded-full border border-zinc-200 bg-white motion-reduce:animate-none dark:border-zinc-800 dark:bg-zinc-900"
            key={chip}
          />
        ))}
      </div>
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-800"
      >
        {[0, 1, 2].map((row) => (
          <div
            className="grid gap-2 border-b border-zinc-200 px-4 py-5 last:border-0 dark:border-zinc-800"
            key={row}
          >
            <span className="h-4 w-2/5 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-800" />
            <span className="h-3 w-3/5 animate-pulse rounded bg-zinc-100 motion-reduce:animate-none dark:bg-zinc-900" />
            <span className="h-3 w-4/5 animate-pulse rounded bg-zinc-100 motion-reduce:animate-none dark:bg-zinc-900" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ApplicationsLoadError({
  message,
  onRetry,
}: {
  message: string | null;
  onRetry: () => void;
}) {
  return (
    <div className="grid gap-3">
      <Notice tone="error">
        {message ?? "Could not load your applications. Check your connection and try again."}
      </Notice>
      <div>
        <Button onClick={onRetry} size="sm" type="button" variant="outline">
          <RotateCw aria-hidden="true" className="h-4 w-4" />
          Try again
        </Button>
      </div>
    </div>
  );
}

export function ApplicationsEmpty() {
  return (
    <div className="grid justify-items-center gap-4 rounded-2xl border border-zinc-200 bg-white p-8 text-center sm:p-12 dark:border-zinc-800 dark:bg-zinc-900">
      <span
        aria-hidden="true"
        className="grid h-12 w-12 place-items-center rounded-full bg-[#FFD50D]/20 text-[#9A6500] dark:bg-[#FFC800]/15 dark:text-[#FFD50D]"
      >
        <FileText className="h-5 w-5" />
      </span>
      <div>
        <h2 className="text-xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50">
          No applications yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-zinc-600 dark:text-zinc-300">
          Bid on a task or send a fixed-price request, and its status will show up
          here. The Poster selects one Tasker per task.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link href="/tasks">
            Browse open tasks
            <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/my-work">Back to My Work</Link>
        </Button>
      </div>
    </div>
  );
}

export function ApplicationsFilteredEmpty({
  filterLabel,
  onShowAll,
}: {
  filterLabel: string;
  onShowAll: () => void;
}) {
  return (
    <div className="grid justify-items-center gap-3 rounded-2xl border border-zinc-200 bg-white px-6 py-12 text-center dark:border-zinc-800 dark:bg-zinc-900">
      <span
        aria-hidden="true"
        className="grid h-11 w-11 place-items-center rounded-full bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
      >
        <Search className="h-5 w-5" />
      </span>
      <div>
        <h2 className="font-semibold text-zinc-950 dark:text-zinc-50">
          No {filterLabel.toLowerCase()} applications
        </h2>
        <p className="mt-1 max-w-sm text-sm leading-6 text-zinc-600 dark:text-zinc-300">
          Nothing matches this filter right now. Other applications may still be
          under another status.
        </p>
      </div>
      <Button onClick={onShowAll} size="sm" type="button" variant="outline">
        Show all applications
      </Button>
    </div>
  );
}

export function ApplicationsSignedOut() {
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
          Sign in to see your applications
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-6 text-zinc-600 dark:text-zinc-300">
          Applications are private to you and the Poster who received them.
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
