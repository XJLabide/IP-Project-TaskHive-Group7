import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Clock, Globe2, MapPin, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Task } from "@/lib/mock-task-store";
import { formatBrowseDistance } from "@/lib/tasks/browse";
import { formatTaskDeadline, taskStatusClass, taskStatusLabel } from "@/lib/tasks/ui";
import { categoryPhoto } from "@/lib/tasks/category-art";

function CategoryArtwork({ task, compact = false, categoryOnly = false }: { task: Task; compact?: boolean; categoryOnly?: boolean }) {
  const image = categoryPhoto(task.category);

  return (
    <div className={`relative isolate overflow-hidden ${compact ? "h-28 sm:h-32" : "h-36 sm:h-40"}`}>
      <Image
        alt=""
        className="object-cover"
        fill
        sizes="(min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw"
        src={image}
      />
      <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/20 to-transparent" />
      <div className="relative flex h-full items-start px-4 py-3 sm:px-5">
        <div className="flex flex-wrap gap-1.5">
          <span className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-semibold text-zinc-800 dark:bg-zinc-950/75 dark:text-zinc-100">
            {task.category || "Task"}
          </span>
          {!categoryOnly && <><span className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-950/75 dark:text-zinc-200">
            {task.fulfillmentMode === "local" ? "Local" : "Remote"}
          </span>
          <span className="rounded-full bg-white/90 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-950/75 dark:text-zinc-200">
            {task.hiringMode === "bidding" ? "Bidding" : "Fixed price"}
          </span></>}
        </div>
      </div>
    </div>
  );
}

function formatBudget(pesos: number) {
  if (pesos <= 0) return "Not set";

  return `PHP ${pesos.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function TaskCard({
  task,
  distanceKm,
  applicationCount,
  variant = "standard",
  preview = false,
}: {
  task: Task;
  /** Computed from the chosen search origin; omit for workspace cards. */
  distanceKm?: number | null;
  /** Live applications from the session store; falls back to the demo count. */
  applicationCount?: number;
  variant?: "standard" | "dashboard" | "browse";
  /** Renders an inert card, used by the create-task composer preview. */
  preview?: boolean;
}) {
  const distanceLabel =
    distanceKm === undefined ? null : formatBrowseDistance(distanceKm);
  const applications = applicationCount ?? task.applications;
  const location =
    task.fulfillmentMode === "local"
      ? `Approx. ${task.location ?? "service area not set"}${distanceLabel ? ` · ${distanceLabel}` : ""}`
      : "Completed online · no location needed";

  if (variant === "browse") {
    const price = task.budget > 0
      ? new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", minimumFractionDigits: task.budget % 1 ? 2 : 0 }).format(task.budget)
      : "Not set";
    const deadline = task.deadline
      ? new Date(task.deadline).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
      : preview
        ? "No deadline set"
        : "Flexible timing";
    const title = task.title || "Untitled draft";
    return (
      <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-colors hover:border-[#9A6500] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-[#FFD50D]">
        <CategoryArtwork task={task} categoryOnly />
        <div className="flex flex-1 flex-col gap-4 p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {preview ? (
                <p className="text-lg font-semibold leading-snug tracking-tight">{title}</p>
              ) : (
                <Link className="text-lg font-semibold leading-snug tracking-tight hover:underline focus-visible:outline-yellow-400" href={`/tasks/${task.id}`}>{title}</Link>
              )}
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">{task.fulfillmentMode === "local" ? "Local" : "Remote"} · {task.hiringMode === "bidding" ? "Bidding" : "Fixed price"}</p>
            </div>
            <span className={`shrink-0 text-lg font-semibold tabular-nums${task.budget > 0 ? " text-[#9A6500] dark:text-[#FFD50D]" : ""}`}>
              {price}
            </span>
          </div>
          <p className="line-clamp-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">{task.description || "No description yet."}</p>
          <div className="grid gap-2 text-xs text-zinc-500 dark:text-zinc-400">
            <p className="flex items-start gap-2"><MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />{task.fulfillmentMode === "remote" ? "Remote" : location}</p>
            <p className="flex flex-wrap gap-x-3 gap-y-1"><span>{deadline}</span><span>{preview ? "No applications yet" : `${applications} ${applications === 1 ? "application" : "applications"}`}</span></p>
          </div>
          <div className="mt-auto flex items-center justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
            <span className="truncate text-xs font-medium text-zinc-600 dark:text-zinc-300">{task.poster}</span>
            {preview ? (
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-dashed border-zinc-300 px-2.5 py-1.5 text-xs font-semibold text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">Draft preview</span>
            ) : (
              <Button asChild size="sm" variant="outline"><Link href={`/tasks/${task.id}`}>View task<ArrowRight aria-hidden="true" className="h-4 w-4" /></Link></Button>
            )}
          </div>
        </div>
      </article>
    );
  }

  return (
    <article
      className={
        variant === "dashboard"
          ? "flex h-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white transition-colors hover:border-[#D19300] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-[#FFD50D]"
          : "group flex h-full flex-col rounded-2xl border border-zinc-200 bg-white p-5 shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#D19300] hover:shadow-[0_8px_24px_rgba(24,24,27,0.08)] dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-[#FFD50D] dark:hover:shadow-[0_8px_24px_rgba(0,0,0,0.24)] sm:p-6"
      }
    >
      <CategoryArtwork compact={variant === "dashboard"} task={task} />
      <div
        className={
          variant === "dashboard"
            ? "flex flex-1 flex-col p-4 sm:p-5"
            : "flex h-full flex-col p-5 sm:p-6"
        }
      >
        {variant === "standard" ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-full bg-[#FFC800]/20 px-2.5 py-1 text-xs font-bold text-zinc-800 dark:bg-[#FFC800]/15 dark:text-zinc-100">
                {task.category || "Uncategorised"}
              </span>
              <span className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                {task.fulfillmentMode === "local" ? "Local" : "Remote"}
              </span>
              <span className="rounded-full border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">
                {task.hiringMode === "bidding" ? "Bidding" : "Fixed price"}
              </span>
            </div>
            {task.status === "open" ? null : (
              <Badge className={`${taskStatusClass(task.status)} shrink-0`}>
                {taskStatusLabel(task.status)}
              </Badge>
            )}
          </div>
        ) : null}

      <Link
        className="mt-3 block w-fit text-lg font-bold leading-snug tracking-tight hover:text-[#D19300] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] focus-visible:ring-offset-4 dark:hover:text-[#FFD50D] dark:focus-visible:ring-offset-zinc-900"
        href={`/tasks/${task.id}`}
      >
        {task.title || "Untitled draft"}
      </Link>
      <p className="mt-2 line-clamp-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
        {task.description || "No description yet."}
      </p>

      <div className="mt-auto grid gap-2.5 pt-5 text-sm text-zinc-600 dark:text-zinc-400">
        <span className="flex items-start gap-2">
          {task.fulfillmentMode === "local" ? (
            <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500" />
          ) : (
            <Globe2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500" />
          )}
          <span className="min-w-0">{location}</span>
        </span>
        <span className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-50 px-2.5 py-1.5 dark:bg-zinc-800/70">
            <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500" />
            {task.deadline ? formatTaskDeadline(task.deadline) : "No deadline yet"}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-50 px-2.5 py-1.5 dark:bg-zinc-800/70">
            <Users aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500" />
            {applications} {applications === 1 ? "application" : "applications"}
          </span>
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-800">
        <div className="min-w-0">
          <p className="text-xs text-zinc-600 dark:text-zinc-400">Posted by</p>
          <p className="truncate text-sm font-semibold">{task.poster}</p>
        </div>
        <div className="ml-auto flex items-center gap-4">
          <div className="text-right">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {task.hiringMode === "bidding" ? "Budget" : "Price"}
            </p>
            <p className="text-xl font-black leading-tight tabular-nums text-zinc-950 dark:text-zinc-50">
              {formatBudget(task.budget)}
            </p>
          </div>
          <Button asChild className="group-hover:bg-[#FFC800] group-hover:text-zinc-950" size="sm" variant="outline">
            <Link href={`/tasks/${task.id}`}>
              {task.status === "draft" ? "Open draft" : "View task"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
      </div>
    </article>
  );
}
