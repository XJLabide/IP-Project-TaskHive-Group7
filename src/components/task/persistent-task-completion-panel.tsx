"use client";

import { useCallback, useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatChatTime } from "@/lib/chat/demo";
import type { CompletionView } from "@/lib/completion/service";
import { MarketplaceApiError, requestData } from "@/lib/marketplace/http";
import type { TaskSummary } from "@/lib/tasks/types";

const minuteMs = 60 * 1000;

function money(cents: number): string {
  return `PHP ${(cents / 100).toFixed(2)}`;
}

function remainingLabel(target: string | null, now: Date): string {
  if (!target) return "";
  const ms = new Date(target).getTime() - now.getTime();
  if (ms <= 0) return "due now";
  const hours = Math.floor(ms / (60 * minuteMs));
  const minutes = Math.floor((ms % (60 * minuteMs)) / minuteMs);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m`;
}

/**
 * Real-data completion controls for the Poster and assigned Tasker. The Tasker
 * submits evidence from the detail page; this card covers the Poster's review,
 * the payout decision, disputes, cancellations, and post-release reviews.
 */
export function PersistentTaskCompletionPanel({
  task,
  isPoster,
  isTasker,
  onChanged,
}: {
  task: TaskSummary;
  isPoster: boolean;
  isTasker: boolean;
  onChanged: () => void;
}) {
  const [view, setView] = useState<CompletionView | null>(null);
  const [hidden, setHidden] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => new Date());

  const [reason, setReason] = useState("");
  const [showDispute, setShowDispute] = useState(false);
  const [cancellationReason, setCancellationReason] = useState("");
  const [showCancellation, setShowCancellation] = useState(false);
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");

  const completionUrl = `/api/tasks/${encodeURIComponent(task.id)}/completion`;

  const applyView = useCallback((next: CompletionView) => {
    setView(next);
    setHidden(false);
  }, []);

  const applyError = useCallback((cause: unknown) => {
    if (
      cause instanceof MarketplaceApiError &&
      (cause.status === 403 || cause.status === 404)
    ) {
      setHidden(true);
      return;
    }
    setError(cause instanceof Error ? cause.message : "Could not load completion details.");
  }, []);

  const load = useCallback(async () => {
    try {
      applyView(await requestData<CompletionView>(completionUrl));
    } catch (cause) {
      applyError(cause);
    }
  }, [applyView, applyError, completionUrl]);

  useEffect(() => {
    let active = true;
    requestData<CompletionView>(completionUrl)
      .then((next) => {
        if (active) applyView(next);
      })
      .catch((cause) => {
        if (active) applyError(cause);
      });
    return () => {
      active = false;
    };
  }, [applyView, applyError, completionUrl]);

  const countsDown = Boolean(
    view?.assignment?.completedAt && !view?.assignment?.payoutReleasedAt,
  );
  useEffect(() => {
    if (!countsDown) return;
    const timer = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(timer);
  }, [countsDown]);

  if (hidden) return null;
  if (!view || !view.assignment) return null;

  const assignment = view.assignment;
  const submitted = Boolean(assignment.completedAt);
  const released = Boolean(assignment.payoutReleasedAt);
  const active = assignment.status === "ACTIVE";
  const isRemote = task.fulfillmentMode === "remote";

  const canConfirm =
    isPoster && submitted && !released && !view.dispute && view.taskStatus === "awaiting_confirmation";
  const canDispute =
    (isPoster || isTasker) &&
    !released &&
    !view.dispute &&
    ["assigned", "in_progress", "awaiting_confirmation"].includes(view.taskStatus);
  const canCancel = active && !released && !view.dispute && !view.cancellation;

  async function post(path: string, body?: unknown) {
    await requestData(`/api/tasks/${encodeURIComponent(task.id)}${path}`, {
      method: "POST",
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  }

  async function handleConfirm() {
    if (busy) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await post("/confirm");
      setFeedback("Payout released. Reviews are now unlocked for both participants.");
      await load();
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not confirm completion.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDispute() {
    if (busy || !reason.trim()) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await post("/dispute", { reason });
      setReason("");
      setShowDispute(false);
      setFeedback("Payout frozen. An Admin reviews the evidence before any money moves.");
      await load();
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not open a dispute.");
    } finally {
      setBusy(false);
    }
  }

  async function handleCancellation() {
    if (busy || cancellationReason.trim().length < 10) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await post("/cancellation", { reason: cancellationReason });
      setCancellationReason("");
      setShowCancellation(false);
      setFeedback("Cancellation requested. Work and payout stay paused while an Admin reviews it.");
      await load();
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not request cancellation.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReview() {
    if (busy) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await requestData("/api/reviews", {
        method: "POST",
        body: JSON.stringify({ taskId: task.id, rating, comment: reviewComment || undefined }),
      });
      setReviewComment("");
      setFeedback(
        "Review submitted. It publishes when the other participant reviews or the 14-day window ends.",
      );
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not submit the review.");
    } finally {
      setBusy(false);
    }
  }

  const statusLabel = released
    ? "Completed · paid"
    : view.dispute
      ? "Disputed · payout frozen"
      : view.cancellation
        ? "Cancellation review · paused"
        : submitted
          ? "Awaiting confirmation"
          : "Work in progress";

  const statusClass = released
    ? "border-[#75D333]/40 bg-[#75D333]/15 text-[#2f6b12] dark:text-[#75D333]"
    : view.dispute
      ? "border-[#F04452]/40 bg-[#F04452]/10 text-[#a01a26] dark:text-[#F04452]"
      : "border-[#FFC800]/40 bg-[#FFD50D]/20 text-zinc-700 dark:bg-[#FFC800]/15 dark:text-zinc-200";

  return (
    <Card>
      <CardContent className="grid gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-bold">Completion</h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {isTasker ? "You are the assigned Tasker." : "You are the Poster."}
            </p>
          </div>
          <Badge className={statusClass}>{statusLabel}</Badge>
        </div>

        <dl className="grid gap-2 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">Held for this task</dt>
            <dd className="font-semibold tabular-nums">{money(assignment.amountCents)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">Platform fee</dt>
            <dd className="tabular-nums">− {money(assignment.platformFeeCents)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">Tasker receives</dt>
            <dd className="font-semibold tabular-nums">{money(assignment.payoutCents)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-zinc-500 dark:text-zinc-400">Payout</dt>
            <dd>
              {released
                ? `Released ${formatChatTime(assignment.payoutReleasedAt ?? "")}`
                : view.dispute
                  ? "Held for dispute review"
                  : view.cancellation
                    ? "Held for cancellation review"
                    : submitted
                      ? `Auto-releases in ${remainingLabel(assignment.autoReleaseAt, now)}`
                      : "Held until completion"}
            </dd>
          </div>
        </dl>

        {error ? (
          <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
            {error}
          </p>
        ) : null}
        {feedback ? (
          <p role="status" className="rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
            {feedback}
          </p>
        ) : null}

        {view.dispute ? (
          <div className="rounded-xl border border-[#F04452]/30 bg-[#F04452]/5 p-4 text-sm leading-6 text-[#a01a26] dark:text-[#F04452]">
            <p className="font-semibold">Payout frozen</p>
            <p className="mt-1">
              {view.dispute.openedByName ?? "A participant"} opened a dispute: “{view.dispute.reason}”
            </p>
            <p className="mt-1 text-xs">
              An Admin reviews the evidence before the payout is released or refunded.
            </p>
          </div>
        ) : null}

        {view.cancellation ? (
          <div className="rounded-xl border border-[#FFC800]/40 bg-[#FFD50D]/10 p-4 text-sm leading-6 text-zinc-700 dark:text-zinc-200">
            <p className="font-semibold">Cancellation under review</p>
            <p className="mt-1">
              {view.cancellation.requestedByName ?? "A participant"} requested cancellation: “{view.cancellation.reason}”
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Work and payout are paused. Admin review target: {formatChatTime(view.cancellation.reviewDueAt)}.
            </p>
          </div>
        ) : null}

        {submitted ? (
          <div className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
            <p className="font-semibold">Submitted evidence</p>
            {assignment.completionNote ? (
              <p className="mt-1 leading-6 text-zinc-600 dark:text-zinc-300">{assignment.completionNote}</p>
            ) : null}
            {assignment.completionUrl ? (
              <a
                className="mt-1 inline-block break-all font-medium text-[#D19300] underline underline-offset-4 dark:text-[#FFD50D]"
                href={assignment.completionUrl}
                rel="noreferrer"
                target="_blank"
              >
                {isRemote ? "Open deliverable" : "Open photo or receipt"}
              </a>
            ) : null}
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
              Submitted {formatChatTime(assignment.completedAt ?? "")}
              {assignment.reminderSentAt ? ` · reminder sent ${formatChatTime(assignment.reminderSentAt)}` : ""}
            </p>
          </div>
        ) : null}

        {canConfirm ? (
          <Button className="w-fit" disabled={busy} onClick={() => void handleConfirm()} size="sm" type="button">
            {busy ? "Releasing…" : "Confirm completion & release payout"}
          </Button>
        ) : null}

        {submitted && !released && !view.dispute ? (
          <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">
            {isPoster
              ? "Review the submitted work. If it looks right, confirm to release the payout; otherwise open a dispute."
              : "Waiting for the Poster to confirm. The payout releases automatically after 48 hours unless a dispute is opened."}
          </p>
        ) : null}

        {released ? (
          <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">
            Payout released {formatChatTime(assignment.payoutReleasedAt ?? "")}. Both participants can now review.
          </p>
        ) : null}

        {canDispute ? (
          <div className="grid gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setShowDispute((open) => !open)} size="sm" type="button" variant="outline">
                {showDispute ? "Cancel dispute" : "Dispute payout"}
              </Button>
            </div>
            {showDispute ? (
              <div className="grid gap-2 rounded-xl border border-[#F04452]/30 p-3">
                <label className="grid gap-2 text-sm font-semibold">
                  What is wrong?
                  <textarea
                    className="min-h-20 rounded-xl border border-zinc-200 bg-white p-3 text-sm font-normal outline-none focus:border-[#D19300] focus:ring-2 focus:ring-[#FFC800]/25 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-[#FFD50D]"
                    onChange={(event) => setReason(event.target.value)}
                    value={reason}
                  />
                </label>
                <Button disabled={busy || !reason.trim()} onClick={() => void handleDispute()} size="sm" type="button" variant="outline">
                  Freeze payout for review
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {canCancel ? (
          <div className="grid gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setShowCancellation((open) => !open)} size="sm" type="button" variant="ghost">
                {showCancellation ? "Keep work active" : "Request cancellation"}
              </Button>
            </div>
            {showCancellation ? (
              <div className="grid gap-2 rounded-xl border border-zinc-200 p-3 dark:border-zinc-700">
                <label className="grid gap-2 text-sm font-semibold">
                  Why should this task be cancelled?
                  <textarea
                    className="min-h-20 rounded-xl border border-zinc-200 bg-white p-3 text-sm font-normal outline-none focus:border-[#D19300] focus:ring-2 focus:ring-[#FFC800]/25 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-[#FFD50D]"
                    onChange={(event) => setCancellationReason(event.target.value)}
                    value={cancellationReason}
                  />
                </label>
                <Button
                  disabled={busy || cancellationReason.trim().length < 10}
                  onClick={() => void handleCancellation()}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Pause work and request review
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}

        {view.review.unlocked && !view.review.mine ? (
          <div className="grid gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-800">
            <p className="text-sm font-semibold">Leave a review</p>
            <label className="grid gap-1 text-sm">
              Rating
              <select
                className="h-10 rounded-xl border border-zinc-200 bg-white px-3 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                onChange={(event) => setRating(Number(event.target.value))}
                value={rating}
              >
                {[5, 4, 3, 2, 1].map((value) => (
                  <option key={value} value={value}>
                    {value} star{value === 1 ? "" : "s"}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Comment (optional)
              <textarea
                className="min-h-20 rounded-xl border border-zinc-200 bg-white p-3 text-sm font-normal outline-none focus:border-[#D19300] focus:ring-2 focus:ring-[#FFC800]/25 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-[#FFD50D]"
                maxLength={2000}
                onChange={(event) => setReviewComment(event.target.value)}
                value={reviewComment}
              />
            </label>
            <Button className="w-fit" disabled={busy} onClick={() => void handleReview()} size="sm" type="button">
              {busy ? "Saving…" : "Submit review"}
            </Button>
          </div>
        ) : null}

        {view.review.mine ? (
          <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">
            You reviewed this task ({view.review.mine.rating}/5).
            {view.review.mine.publishedAt
              ? ` Published ${formatChatTime(view.review.mine.publishedAt)}.`
              : " It publishes when the other participant reviews or the 14-day window ends."}
          </p>
        ) : null}

        {view.review.counterpart ? (
          <div className="rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
            <p className="font-semibold">Their review</p>
            <p className="mt-1">
              {view.review.counterpart.rating}/5
              {view.review.counterpart.comment ? ` — ${view.review.counterpart.comment}` : ""}
            </p>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
