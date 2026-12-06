"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Inbox } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { useMarketplace } from "@/lib/mock-marketplace-store";
import { useMockTasks } from "@/lib/mock-task-store";
import {
  approvalFor,
  type DemoApplication,
} from "@/lib/applications/demo";
import { applicationStatusClass, applicationStatusLabel } from "@/lib/applications/ui";
import { applicationSummaryLabel } from "@/lib/applications/summary";
import type { ApplicationKind, ApplicationStatus } from "@/lib/applications/rules";
import { useViewer } from "@/components/viewer/viewer-provider";
import type { TaskSummary } from "@/lib/tasks/types";
import { requestData } from "@/lib/marketplace/http";
import type { ApplicationView } from "@/lib/applications/service";
import { shouldUseMarketplacePreview } from "@/lib/marketplace/preview";

function money(cents: number): string {
  return `PHP ${(cents / 100).toFixed(2)}`;
}

function moneyFromAmount(amount: number): string {
  return `PHP ${amount.toFixed(2)}`;
}

function initialsFor(name: string): string {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2);
  return initials ? initials.toUpperCase() : "TH";
}

/** One applicant, with a fixed layout so names, amounts, and actions line up. */
function ApplicationCard({
  name,
  kind,
  status,
  amountCents,
  listedPrice,
  estimatedTime,
  message,
  action,
  blockedReason,
}: {
  name: string;
  kind: ApplicationKind;
  status: ApplicationStatus;
  amountCents: number | null;
  listedPrice: number;
  estimatedTime: string | null;
  message: string | null;
  action: ReactNode;
  blockedReason?: string | null;
}) {
  const kindLabel = kind === "bid" ? "Bid" : "Fixed-price request";
  const displayName = name.trim() || "Tasker";
  const price = amountCents !== null ? money(amountCents) : listedPrice > 0 ? moneyFromAmount(listedPrice) : null;

  return (
    <article className="rounded-2xl border border-zinc-200 bg-white p-5 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-zinc-900 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-950"
          >
            {initialsFor(displayName)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-zinc-950 dark:text-zinc-50">
              {displayName}
            </p>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              {kindLabel}
              {estimatedTime ? ` · ${estimatedTime}` : ""}
            </p>
          </div>
        </div>
        {price ? (
          <div className="shrink-0 text-right">
            <p className="text-base font-bold tabular-nums text-zinc-950 dark:text-zinc-50">
              {price}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {amountCents !== null ? "Bid" : "Listed price"}
            </p>
          </div>
        ) : null}
      </div>

      {message ? (
        <p className="mt-4 max-h-24 overflow-y-auto whitespace-pre-line text-sm leading-6 text-zinc-600 dark:text-zinc-300">
          {message}
        </p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
        <div className="flex flex-wrap items-center gap-2">
          <Badge className={applicationStatusClass(status)}>
            {applicationStatusLabel(status)}
          </Badge>
          {blockedReason ? (
            <span className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
              {blockedReason}
            </span>
          ) : null}
        </div>
        {action}
      </div>
    </article>
  );
}

function ApplicationsSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-3">
      <span className="sr-only" role="status">
        Loading applications…
      </span>
      {[0, 1].map((item) => (
        <div
          aria-hidden="true"
          className="h-36 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900"
          key={item}
        />
      ))}
    </div>
  );
}

function EmptyApplications() {
  return (
    <Card>
      <CardContent className="grid place-items-center gap-3 p-8 text-center">
        <span
          aria-hidden="true"
          className="grid h-11 w-11 place-items-center rounded-full bg-[#FFD50D]/20 text-[#9A6500] dark:bg-[#FFC800]/15 dark:text-[#FFD50D]"
        >
          <Inbox className="h-5 w-5" />
        </span>
        <div>
          <p className="font-semibold">No applications yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            Taskers can apply while the task is open. Share the task or check
            back later to compare offers.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

export function TaskApplications({
  task,
  readOnly = false,
}: {
  task: TaskSummary;
  readOnly?: boolean;
}) {
  const { isPreview } = useViewer();
  return shouldUseMarketplacePreview(isPreview)
    ? <DemoTaskApplications readOnly={readOnly} task={task} />
    : <PersistentTaskApplications key={task.id} readOnly={readOnly} task={task} />;
}

function DemoTaskApplications({
  task,
  readOnly = false,
}: {
  task: TaskSummary;
  readOnly?: boolean;
}) {
  const { applicationsForTask, assignmentForTask, selectTasker } = useMarketplace();
  const { setStatus } = useMockTasks();
  const [feedback, setFeedback] = useState("");
  const [selectionCandidate, setSelectionCandidate] = useState<DemoApplication | null>(null);
  const applications = applicationsForTask(task.id);
  const assignment = assignmentForTask(task.id);
  const hasSelection =
    assignment?.status === "pending_payment" || assignment?.status === "active";

  function handleSelect(application: DemoApplication) {
    setSelectionCandidate(application);
  }

  function confirmSelectTasker() {
    const application = selectionCandidate;
    if (!application) return;

    const result = selectTasker({ task, application });
    setSelectionCandidate(null);
    if (!result.ok) {
      setFeedback(result.reason);
      return;
    }

    setStatus(task.id, "pending_payment");
    setFeedback(
      `Selected ${application.tasker}. Continue to payment below; the hold ends in 24 hours.`,
    );
  }

  if (applications.length === 0) return <EmptyApplications />;

  return (
    <div className="grid gap-3">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        {applicationSummaryLabel(applications)}
      </p>
      <p className="text-xs text-zinc-400 dark:text-zinc-500">
        Demo applications come from this browser session.
      </p>
      {feedback ? <Notice tone="success">{feedback}</Notice> : null}

      {applications.map((application) => {
        const approval = approvalFor(application, task);
        const selectable =
          approval.approvable &&
          !readOnly &&
          !hasSelection &&
          task.status === "open";

        return (
          <ApplicationCard
            action={
              !approval.approvable ? null : readOnly ? (
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Hiring closed
                </span>
              ) : (
                <Button
                  disabled={!selectable}
                  onClick={() => handleSelect(application)}
                  size="sm"
                  type="button"
                >
                  {hasSelection ? "Tasker selected" : "Select Tasker"}
                </Button>
              )
            }
            amountCents={application.amountCents}
            blockedReason={approval.approvable ? null : approval.reason}
            estimatedTime={application.estimatedTime}
            key={application.id}
            kind={application.kind}
            listedPrice={task.budget}
            message={application.message}
            name={application.tasker}
            status={application.status}
          />
        );
      })}
      <TaskerSelectionDialog
        actionLabel="Select Tasker"
        onCancel={() => setSelectionCandidate(null)}
        onConfirm={confirmSelectTasker}
        open={selectionCandidate !== null}
        taskerName={selectionCandidate?.tasker ?? "this Tasker"}
      />
    </div>
  );
}

function PersistentTaskApplications({
  task,
  readOnly = false,
}: {
  task: TaskSummary;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [applications, setApplications] = useState<ApplicationView[]>([]);
  const [role, setRole] = useState<"poster" | "tasker" | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [reloadCount, setReloadCount] = useState(0);
  const [selectionCandidate, setSelectionCandidate] = useState<ApplicationView | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void requestData<{ role: "poster" | "tasker"; applications: ApplicationView[] }>(
      `/api/tasks/${encodeURIComponent(task.id)}/bids`,
      { signal: controller.signal },
    )
      .then((result) => {
        setRole(result.role);
        setApplications(result.applications);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : "Could not load applications.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [task.id, reloadCount]);

  function openSelection(application: ApplicationView) {
    setSelectionCandidate(application);
  }

  async function confirmSelectTasker() {
    const application = selectionCandidate;
    if (!application || savingId !== null) return;
    setSavingId(application.id);
    setError("");
    try {
      await requestData(`/api/tasks/${encodeURIComponent(task.id)}/hire`, {
        method: "POST",
        body: JSON.stringify({ taskerId: application.taskerId }),
      });
      setSelectionCandidate(null);
      router.push(`/checkout?taskId=${encodeURIComponent(task.id)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not select this Tasker.");
      setSelectionCandidate(null);
    } finally {
      setSavingId(null);
    }
  }

  if (loading) return <ApplicationsSkeleton />;
  if (error && applications.length === 0) {
    return (
      <div className="grid gap-3">
        <Notice tone="error">Could not load the applications for this task. Please try again.</Notice>
        <div>
          <Button
            onClick={() => {
              setError("");
              setLoading(true);
              setReloadCount((count) => count + 1);
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }
  if (applications.length === 0) return <EmptyApplications />;

  return (
    <div className="grid gap-3">
      {role === "poster" ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          {applicationSummaryLabel(applications)}
        </p>
      ) : (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Only the Poster can review other Taskers’ applications.
        </p>
      )}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {applications.map((application) => {
        const selectable = role === "poster" && application.approvable && !readOnly && task.status === "open";
        return (
          <ApplicationCard
            action={
              !application.approvable ? null : readOnly ? (
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Hiring closed
                </span>
              ) : (
                <Button
                  disabled={!selectable || savingId !== null}
                  onClick={() => openSelection(application)}
                  size="sm"
                  type="button"
                >
                  {savingId === application.id ? "Starting checkout…" : "Select Tasker"}
                </Button>
              )
            }
            amountCents={application.amountCents}
            blockedReason={application.approvable ? null : application.blockedReason}
            estimatedTime={application.estimatedTime}
            key={application.id}
            kind={application.kind}
            listedPrice={task.budget}
            message={application.message}
            name={application.taskerName ?? "Tasker"}
            status={application.status}
          />
        );
      })}
      <TaskerSelectionDialog
        actionLabel="Select and continue to payment"
        busy={savingId !== null}
        onCancel={() => setSelectionCandidate(null)}
        onConfirm={() => void confirmSelectTasker()}
        open={selectionCandidate !== null}
        taskerName={selectionCandidate?.taskerName ?? "this Tasker"}
      />
    </div>
  );
}

function TaskerSelectionDialog({
  actionLabel,
  busy = false,
  onCancel,
  onConfirm,
  open,
  taskerName,
}: {
  actionLabel: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  open: boolean;
  taskerName: string;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      aria-describedby={descriptionId}
      aria-labelledby={titleId}
      aria-modal="true"
      className="fixed inset-0 m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-zinc-200 bg-white p-0 text-zinc-950 shadow-2xl backdrop:bg-black/60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onCancel();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
      ref={dialogRef}
    >
      <div className="grid gap-5 p-6">
        <div className="grid gap-2">
          <h2 className="text-lg font-semibold" id={titleId}>Select {taskerName}?</h2>
          <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300" id={descriptionId}>
            The Tasker will be reserved for 24 hours while you complete payment. Other applications stay pending.
          </p>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button autoFocus disabled={busy} onClick={onCancel} type="button" variant="outline">
            Cancel
          </Button>
          <Button disabled={busy} onClick={onConfirm} type="button">
            {busy ? "Starting checkout…" : actionLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
