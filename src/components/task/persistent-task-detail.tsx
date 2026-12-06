"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Globe2, MapPin, Pencil, Trash2 } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PublicShell } from "@/components/layout/public-shell";
import { TaskApplicationPanel } from "@/components/task/task-application-panel";
import { TaskApplications } from "@/components/task/task-applications";
import { TaskChat } from "@/components/task/task-chat";
import { TaskLocationMap } from "@/components/task/task-location-map";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { useViewer } from "@/components/viewer/viewer-provider";
import { requestData } from "@/lib/marketplace/http";
import type { PublicTaskDetail } from "@/lib/tasks/discovery";
import { publicTaskToSummary } from "@/lib/tasks/public-ui";
import { formatTaskDeadline, taskStatusClass, taskStatusLabel } from "@/lib/tasks/ui";
import { TaskProgress } from "@/components/task/task-progress";
import { evidenceError } from "@/lib/completion/rules";
import { PersistentTaskCompletionPanel } from "@/components/task/persistent-task-completion-panel";
import { nextStepFor, type ProgressAudience } from "@/lib/tasks/progress";
import { cn } from "@/lib/utils";

export function PersistentTaskDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { viewer } = useViewer();
  const [detail, setDetail] = useState<PublicTaskDetail | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const refreshDetail = useCallback(async () => {
    try {
      const next = await requestData<PublicTaskDetail>(
        `/api/tasks/${encodeURIComponent(id)}`,
      );
      setDetail(next);
    } catch {
      // Keep the current view; the action feedback already explains failures.
    }
  }, [id]);
  const [completionNote, setCompletionNote] = useState("");
  const [completionUrl, setCompletionUrl] = useState("");
  const [completionError, setCompletionError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void requestData<PublicTaskDetail>(`/api/tasks/${encodeURIComponent(id)}`, { signal: controller.signal })
      .then((task) => {
        setDetail(task);
        setLoadedId(id);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : "Could not load this task.");
          setLoadedId(id);
        }
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (detail?.taskStatus !== "pending_payment") return;
    const controller = new AbortController();
    let refreshing = false;
    const refresh = () => {
      if (document.visibilityState !== "visible" || refreshing) return;
      refreshing = true;
      void requestData<PublicTaskDetail>(`/api/tasks/${encodeURIComponent(id)}`, { signal: controller.signal })
        .then((next) => {
          if (!controller.signal.aborted) setDetail(next);
        })
        .catch(() => {
          // A later poll will retry a transient refresh failure.
        })
        .finally(() => {
          refreshing = false;
        });
    };
    const interval = window.setInterval(refresh, 15_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [detail?.taskStatus, id]);

  const paymentReturn = searchParams.get("payment");
  const notice = searchParams.get("notice");
  const task = detail
    ? publicTaskToSummary(detail, { status: detail.taskStatus, exactAddress: detail.exactAddress })
    : null;
  const loading = loadedId !== id;
  const isOwner = detail?.isPoster ?? false;
  const isOpen = detail?.taskStatus === "open";
  const isDraft = detail?.taskStatus === "draft";
  const hasAssignment = ["assigned", "in_progress", "awaiting_confirmation", "completed", "disputed", "cancellation_review"].includes(detail?.taskStatus ?? "");

  async function runTaskAction(path: string, method: string, successMessage: string) {
    if (!detail || saving) return;
    setSaving(true);
    setError("");
    setActionMessage("");
    try {
      await requestData(path, { method });
      const next = await requestData<PublicTaskDetail>(`/api/tasks/${encodeURIComponent(id)}`);
      setDetail(next);
      setActionMessage(successMessage);
      router.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this task.");
    } finally {
      setSaving(false);
    }
  }

  function cancelTask() {
    if (!detail || !window.confirm(`Cancel “${detail.title}”? The task and application history will be retained.`)) return;
    void runTaskAction(`/api/tasks/${encodeURIComponent(id)}/cancel`, "POST", "Task cancelled. Its history is retained.");
  }

  function deleteDraft() {
    if (!detail || !window.confirm(`Delete draft “${detail.title}”? This permanently removes it.`)) return;
    void requestData(`/api/tasks/${encodeURIComponent(id)}`, { method: "DELETE" })
      .then(() => router.push("/tasks"))
      .catch((reason: unknown) => setError(reason instanceof Error ? reason.message : "Could not delete this draft."));
  }

  async function submitTaskCompletion() {
    if (!detail || !task || saving) return;
    const problem = evidenceError(task.fulfillmentMode, {
      note: completionNote || null,
      url: completionUrl || null,
    });
    if (problem) {
      setCompletionError(problem);
      return;
    }

    setCompletionError("");
    setSaving(true);
    setError("");
    setActionMessage("");
    try {
      await requestData(`/api/tasks/${encodeURIComponent(id)}/complete`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          note: completionNote.trim() || null,
          evidenceUrl: completionUrl.trim() || null,
        }),
      });
      const next = await requestData<PublicTaskDetail>(`/api/tasks/${encodeURIComponent(id)}`);
      setDetail(next);
      setCompletionNote("");
      setCompletionUrl("");
      setActionMessage("Completion submitted. The Poster has been notified to review and confirm.");
      router.refresh();
    } catch (reason) {
      setCompletionError(reason instanceof Error ? reason.message : "Could not submit completion.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <AppShell title="Task details" description="Loading your TaskHive task.">
        <p className="text-sm text-zinc-500 dark:text-zinc-400" role="status">
          Loading task…
        </p>
      </AppShell>
    );
  }

  if (error && !detail) {
    const Shell = viewer.signedIn ? AppShell : PublicShell;
    return (
      <Shell title="Task not found" description="This task is unavailable.">
        <Card className="grid max-w-xl gap-4 p-6">
          <p role="alert">{error}</p>
          <Button asChild className="w-fit" variant="outline">
            <Link href="/tasks">Back to Browse Tasks</Link>
          </Button>
        </Card>
      </Shell>
    );
  }

  if (!detail || !task) return null;

  const Shell = viewer.signedIn ? AppShell : PublicShell;
  const audience: ProgressAudience = isOwner ? "poster" : viewer.signedIn ? "tasker" : "guest";
  const step = nextStepFor(detail.taskStatus, audience);
  const status = detail.taskStatus;
  const pin =
    typeof task.latitude === "number" && typeof task.longitude === "number"
      ? { latitude: task.latitude, longitude: task.longitude }
      : null;
  const posted = formatPostedDate(detail.publishedAt);
  const isAssignedTasker = detail.isAssignedTasker;
  const canFinish = isAssignedTasker && (status === "assigned" || status === "in_progress");
  const showApplications =
    isOwner &&
    (isOpen || status === "pending_payment" || hasAssignment || status === "cancelled");
  const hasActions = isOwner
    ? isDraft || isOpen || status === "pending_payment" || status === "awaiting_confirmation"
    : isOpen || canFinish;
  const budgetLabel = task.budget > 0 ? `PHP ${task.budget.toFixed(2)}` : "Not set";

  return (
    <Shell
      breadcrumb={{ href: "/tasks", label: "Browse tasks" }}
      description=""
      title="Task details"
    >
      <div className="grid gap-5">
        {paymentReturn === "success" ? (
          <Notice tone="success">
            You returned from checkout. Task status reflects the provider’s confirmation.
          </Notice>
        ) : null}
        {paymentReturn === "cancelled" ? (
          <Notice tone="info">Checkout was cancelled. No payment was confirmed.</Notice>
        ) : null}
        {notice && ["Task published.", "Task changes saved.", "Draft saved."].includes(notice) ? (
          <Notice tone="success">{notice}</Notice>
        ) : null}
        {error ? <Notice tone="error">{error}</Notice> : null}
        {actionMessage ? <Notice tone="success">{actionMessage}</Notice> : null}
      </div>

      <div className="mt-5 grid gap-6">
        <Card className="overflow-hidden border-zinc-200/90 bg-[#FFFDF7] dark:border-zinc-800 dark:bg-zinc-900">
          <div className="grid gap-5 p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge className="border-[#FFC800]/40 bg-[#FFD50D]/25 text-zinc-800 dark:border-[#FFC800]/25 dark:bg-[#FFC800]/15 dark:text-zinc-100">
                  {task.category || "Uncategorised"}
                </Badge>
                <Badge>{task.fulfillmentMode === "local" ? "Local" : "Remote"}</Badge>
                <Badge>{task.hiringMode === "bidding" ? "Bidding" : "Fixed price"}</Badge>
              </div>
              <Badge className={taskStatusClass(status)}>{taskStatusLabel(status)}</Badge>
            </div>

            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-bold tracking-tight text-zinc-950 sm:text-3xl dark:text-zinc-50">
                {task.title || "Untitled draft"}
              </h1>
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                Posted by {task.poster}
                {posted ? ` · ${posted}` : ""}
              </p>
            </div>

            <dl className="grid grid-cols-2 gap-4 border-y border-zinc-200/70 py-4 sm:grid-cols-3 dark:border-zinc-800">
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-xs font-medium uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
                  {task.hiringMode === "bidding" ? "Budget" : "Price"}
                </dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {budgetLabel}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
                  Deadline
                </dt>
                <dd className="mt-1 text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  {task.deadline ? formatTaskDeadline(task.deadline) : "Not set"}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-medium uppercase tracking-[0.1em] text-zinc-500 dark:text-zinc-400">
                  Applications
                </dt>
                <dd className="mt-1 text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                  {task.applications}
                </dd>
              </div>
            </dl>

            <TaskProgress status={status} />
          </div>
        </Card>

        <div className={cn("grid gap-6 lg:items-start", hasActions && "lg:grid-cols-[minmax(0,1fr)_360px]")}>
          <div className={cn("grid gap-6", hasActions && "order-2 lg:order-1")}>
            <Card>
              <div className="grid gap-3 p-5 sm:p-6">
                <h2 className="text-base font-bold">About this task</h2>
                <p className="max-w-[70ch] whitespace-pre-line text-sm leading-7 text-zinc-600 dark:text-zinc-300">
                  {task.description || "No description yet."}
                </p>
              </div>
            </Card>

            <Card>
              <div className="grid gap-4 p-5 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold">
                    {task.fulfillmentMode === "local" ? "Location" : "How this task is done"}
                  </h2>
                  <Badge>{task.fulfillmentMode === "local" ? "Local task" : "Remote task"}</Badge>
                </div>

                {task.fulfillmentMode === "local" ? (
                  <>
                    {detail.addressVisible && task.addressLine ? (
                      <div className="rounded-xl border border-[#FFC800]/40 bg-[#FFD50D]/10 p-4 dark:border-[#FFC800]/25 dark:bg-[#FFC800]/10">
                        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#9A6500] dark:text-[#FFD50D]">
                          Service address
                        </p>
                        <p className="mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                          {task.addressLine}
                        </p>
                      </div>
                    ) : null}

                    {pin ? (
                      <TaskLocationMap
                        className="h-[220px] sm:h-[280px]"
                        label={task.location ?? "the service area"}
                        latitude={pin.latitude}
                        longitude={pin.longitude}
                      />
                    ) : (
                      <div className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                        <MapPin aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#D19300] dark:text-[#FFD50D]" />
                        <div>
                          <p className="text-sm font-semibold">Approximate area</p>
                          <p className="mt-1 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                            {task.location ?? "Service area not set"} · No map pin was added for this task.
                          </p>
                        </div>
                      </div>
                    )}

                    <div className="grid gap-1">
                      <p className="flex items-start gap-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                        <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-[#D19300] dark:text-[#FFD50D]" />
                        Approximate area: {task.location ?? "not set"}
                      </p>
                      <p className="pl-6 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                        {detail.addressVisible
                          ? "The pin marks the approximate area. Use the service address above for the exact location."
                          : "The exact address is shared with the selected Tasker after payment is confirmed."}
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="flex items-start gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <Globe2 aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[#D19300] dark:text-[#FFD50D]" />
                    <div>
                      <p className="text-sm font-semibold">Completed online</p>
                      <p className="mt-1 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                        The Tasker delivers the work remotely. No service location or map is needed
                        for this task.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </Card>

            {detail.paymentSummary && !hasAssignment ? (
              <Card>
                <div className="grid gap-3 p-5 sm:p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold">Payment</h2>
                      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        The Poster pays the agreed task amount. The platform fee comes out of the
                        Tasker payout.
                      </p>
                    </div>
                    <Badge>{paymentStatusLabel(detail.paymentSummary.status)}</Badge>
                  </div>
                  <p className="text-sm text-zinc-600 dark:text-zinc-300">
                    {paymentStatusMessage(detail.paymentSummary.status)}
                  </p>
                  {isAssignedTasker && status === "pending_payment" ? (
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      You are the selected Tasker. The Poster is completing payment.
                    </p>
                  ) : null}
                  <dl className="grid gap-2 text-sm">
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-500 dark:text-zinc-400">
                        {detail.paymentSummary.status === "PAID_PENDING_COMPLETION"
                          ? "Payment received"
                          : detail.paymentSummary.status === "RELEASED"
                            ? "Total paid"
                            : "Payment amount"}
                      </dt>
                      <dd className="font-semibold tabular-nums">
                        PHP {(detail.paymentSummary.amountCents / 100).toFixed(2)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-zinc-500 dark:text-zinc-400">Platform fee</dt>
                      <dd className="tabular-nums">
                        − PHP {(detail.paymentSummary.platformFeeCents / 100).toFixed(2)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4 border-t border-zinc-100 pt-2 font-semibold dark:border-zinc-800">
                      <dt>Tasker receives</dt>
                      <dd className="tabular-nums">
                        PHP {(detail.paymentSummary.payoutCents / 100).toFixed(2)}
                      </dd>
                    </div>
                  </dl>
                  <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                    Task completion is confirmed after the Tasker submits the work and the Poster
                    confirms it, or after the 48-hour review period if no dispute is opened.
                    {detail.paymentSummary.holdExpiresAt &&
                    ["UNPAID", "CHECKOUT_STARTED"].includes(detail.paymentSummary.status)
                      ? ` The payment hold expires ${new Date(detail.paymentSummary.holdExpiresAt).toLocaleString()}.`
                      : ""}
                  </p>
                </div>
              </Card>
            ) : null}

            {hasAssignment ? (
              <section aria-labelledby="work-heading" className="grid scroll-mt-24 gap-3" id="completion">
                <h2 className="text-base font-bold" id="work-heading">
                  Work &amp; payment
                </h2>
                <PersistentTaskCompletionPanel
                  isPoster={isOwner}
                  isTasker={isAssignedTasker}
                  onChanged={() => void refreshDetail()}
                  task={task}
                />
              </section>
            ) : null}

            {showApplications ? (
              <section aria-labelledby="applications-heading" className="grid scroll-mt-24 gap-3" id="applications">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-bold" id="applications-heading">
                    Applications
                  </h2>
                  <Badge className="tabular-nums">{task.applications}</Badge>
                </div>
                {status === "cancelled" ? (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">Kept for history.</p>
                ) : null}
                <TaskApplications readOnly={!isOpen} task={task} />
              </section>
            ) : null}

            {!isDraft ? <TaskChat isOwner={isOwner} task={task} /> : null}
          </div>

          {hasActions ? (
            <aside aria-label="Task actions" className="order-1 grid content-start gap-5 lg:order-2 lg:sticky lg:top-20">
              {isOwner ? (
                <Card>
                  <div className="grid gap-5 p-5">
                    <StepHeading eyebrow="Next step" step={step} />

                    {isOpen ? (
                      <Button asChild className="w-full">
                        <a href="#applications">Review applications</a>
                      </Button>
                  ) : null}

                  {status === "pending_payment" ? (
                    <Button asChild className="w-full">
                      <Link href={`/checkout?taskId=${encodeURIComponent(id)}`}>
                        Continue to payment
                      </Link>
                    </Button>
                  ) : null}

                  {status === "awaiting_confirmation" ? (
                    <Button asChild className="w-full">
                      <a href="#completion">Review completion</a>
                    </Button>
                  ) : null}

                  {isDraft || isOpen ? (
                    <div className="grid gap-2 border-t border-zinc-100 pt-4 dark:border-zinc-800">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500 dark:text-zinc-400">
                        Manage task
                      </p>
                      {isDraft ? (
                        <>
                          <Button
                            disabled={saving}
                            onClick={() => void runTaskAction(`/api/tasks/${encodeURIComponent(id)}/publish`, "POST", "Task published.")}
                            type="button"
                          >
                            {saving ? "Publishing…" : "Publish task"}
                          </Button>
                          <Button asChild variant="outline">
                            <Link href={`/tasks/${id}/edit`}>
                              <Pencil className="h-4 w-4" />Edit draft
                            </Link>
                          </Button>
                          <Button disabled={saving} onClick={deleteDraft} type="button" variant="outline">
                            <Trash2 className="h-4 w-4" />Delete draft
                          </Button>
                        </>
                      ) : (
                        <>
                          <Button asChild variant="outline">
                            <Link href={`/tasks/${id}/edit`}>
                              <Pencil className="h-4 w-4" />Edit task
                            </Link>
                          </Button>
                          <Button disabled={saving} onClick={cancelTask} type="button" variant="outline">
                            Cancel task
                          </Button>
                        </>
                      )}
                    </div>
                  ) : null}
                </div>
              </Card>
            ) : isOpen && !viewer.signedIn ? (
              <Card>
                <div className="grid gap-4 p-5">
                  <StepHeading eyebrow="Next step" step={step} />
                  <Button asChild className="w-full">
                    <Link href="/login">Sign in to apply</Link>
                  </Button>
                </div>
              </Card>
            ) : isOpen ? (
              <TaskApplicationPanel task={task} />
            ) : (
              <Card>
                <div className="grid gap-4 p-5">
                  <StepHeading
                    body={
                      task.fulfillmentMode === "remote"
                        ? "Attach your deliverable link to mark this task as finished."
                        : "Describe the completed work to mark this task as finished."
                    }
                    eyebrow="Next step"
                    title="Finish task"
                  />
                  <label className="grid gap-1.5 text-sm font-medium">
                    {task.fulfillmentMode === "remote" ? "Note (optional)" : "Completion note"}
                    <textarea
                      className="min-h-24 rounded-xl border border-zinc-300 bg-white p-3 text-sm font-normal outline-none focus:border-[#D19300] focus:ring-2 focus:ring-[#FFC800]/25 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-[#FFD50D]"
                      onChange={(event) => {
                        setCompletionNote(event.target.value);
                        if (completionError) setCompletionError("");
                      }}
                      placeholder={
                        task.fulfillmentMode === "remote"
                          ? "Optional note about the deliverable."
                          : "What did you complete?"
                      }
                      value={completionNote}
                    />
                  </label>
                  <label className="grid gap-1.5 text-sm font-medium">
                    {task.fulfillmentMode === "remote" ? "Deliverable link" : "Photo or receipt link (optional)"}
                    <input
                      className="h-11 rounded-xl border border-zinc-300 bg-white px-3 text-sm font-normal outline-none focus:border-[#D19300] focus:ring-2 focus:ring-[#FFC800]/25 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-[#FFD50D]"
                      onChange={(event) => {
                        setCompletionUrl(event.target.value);
                        if (completionError) setCompletionError("");
                      }}
                      placeholder="https://…"
                      type="url"
                      value={completionUrl}
                    />
                  </label>
                  {completionError ? <Notice tone="error">{completionError}</Notice> : null}
                  <Button className="w-full" disabled={saving} onClick={() => void submitTaskCompletion()} type="button">
                    {saving ? "Submitting…" : "Mark task as finished"}
                  </Button>
                </div>
              </Card>
            )}
          </aside>
          ) : null}
        </div>
      </div>
    </Shell>
  );
}

function StepHeading({
  eyebrow,
  step,
  title,
  body,
}: {
  eyebrow: string;
  step?: { title: string; body: string };
  title?: string;
  body?: string;
}) {
  const resolvedTitle = title ?? step?.title ?? "";
  const resolvedBody = body ?? step?.body ?? "";

  return (
    <div className="grid gap-1">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D19300] dark:text-[#FFD50D]">
        {eyebrow}
      </p>
      <h2 className="text-base font-bold">{resolvedTitle}</h2>
      <p className="text-sm leading-6 text-zinc-500 dark:text-zinc-400">{resolvedBody}</p>
    </div>
  );
}

function formatPostedDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila",
    month: "short",
    day: "numeric",
  }).format(date);
}

function paymentStatusLabel(status: string) {
  if (status === "PAID_PENDING_COMPLETION") return "Payment confirmed";
  if (status === "RELEASED") return "Payout released";
  if (status === "REFUNDED") return "Refunded";
  if (status === "DISPUTED") return "Payment under review";
  if (status === "CHECKOUT_STARTED") return "Awaiting payment";
  return "Payment not completed";
}

function paymentStatusMessage(status: string) {
  if (status === "PAID_PENDING_COMPLETION") return "Payment confirmed. The task is now in progress; it becomes complete after the work is submitted and reviewed.";
  if (status === "RELEASED") return "Payment was confirmed and the Tasker payout was released.";
  if (status === "REFUNDED") return "This payment was refunded.";
  if (status === "DISPUTED") return "Payment was received, but payout is paused while the issue is reviewed.";
  if (status === "CHECKOUT_STARTED") return "Waiting for Maya to confirm the Poster’s payment.";
  return "Payment was not completed. The Poster can retry checkout.";
}
