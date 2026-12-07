"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { GateNotice } from "@/components/viewer/gate-notice";
import { useViewer } from "@/components/viewer/viewer-provider";
import { useMarketplace } from "@/lib/mock-marketplace-store";
import {
  applicationStatusLabel,
  kindForTask,
  type ApplicationFormErrors,
  type ApplicationFormValues,
} from "@/lib/applications/demo";
import { canWithdraw } from "@/lib/applications/rules";
import { applicationStatusClass, displayApplicationStatus } from "@/lib/applications/ui";
import { formatTaskDeadline } from "@/lib/tasks/ui";
import { deadlinePassed } from "@/lib/tasks/deadline";
import type { TaskSummary } from "@/lib/tasks/types";
import { requestData } from "@/lib/marketplace/http";
import { budgetToCents } from "@/lib/tasks/ui";
import type { ApplicationView } from "@/lib/applications/service";
import { applicationFormErrors } from "@/lib/applications/demo";
import { shouldUseMarketplacePreview } from "@/lib/marketplace/preview";

const inputClass =
  "h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-sm text-zinc-950 outline-none focus:border-[#D19300] focus:ring-2 focus:ring-[#FFC800]/25 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-[#FFD50D]";

const textareaClass =
  "min-h-24 rounded-xl border border-zinc-300 bg-white p-3 text-sm font-normal text-zinc-950 outline-none focus:border-[#D19300] focus:ring-2 focus:ring-[#FFC800]/25 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-[#FFD50D]";

const emptyValues: ApplicationFormValues = { amount: "", message: "", estimatedTime: "" };

type FeedbackTone = "success" | "error";

export function TaskApplicationPanel({ task }: { task: TaskSummary }) {
  const { isPreview } = useViewer();
  return shouldUseMarketplacePreview(isPreview)
    ? <DemoTaskApplicationPanel task={task} />
    : <PersistentTaskApplicationPanel key={task.id} task={task} />;
}

function PanelHeading({
  children,
  badge,
}: {
  children: React.ReactNode;
  badge?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h2 className="text-base font-bold">{children}</h2>
      {badge}
    </div>
  );
}

function DemoTaskApplicationPanel({ task }: { task: TaskSummary }) {
  const { viewer } = useViewer();
  const {
    applicationsForTask,
    liveApplication,
    submit,
    withdraw,
  } = useMarketplace();
  const [values, setValues] = useState<ApplicationFormValues>(emptyValues);
  const [errors, setErrors] = useState<ApplicationFormErrors>({});
  const [feedback, setFeedback] = useState("");
  const [feedbackTone, setFeedbackTone] = useState<FeedbackTone>("success");
  const [saving, setSaving] = useState(false);

  const tasker = viewer.displayName;
  const kind = kindForTask(task);
  const mine = tasker
    ? applicationsForTask(task.id).find((application) => application.tasker === tasker)
    : null;
  const live = tasker ? liveApplication(task.id, tasker) : null;
  const displayStatus = live
    ? displayApplicationStatus(live.status, task.status)
    : null;
  const expired = deadlinePassed(task.deadline);
  const canApply = viewer.canApply && task.status === "open" && !expired && !live;

  function update<Key extends keyof ApplicationFormValues>(
    key: Key,
    value: ApplicationFormValues[Key],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!tasker) return;

    setSaving(true);
    setFeedback("");
    // Keep the demo send state visible long enough to review.
    await new Promise((resolve) => setTimeout(resolve, 250));

    const result = submit({
      task,
      tasker,
      values,
    });
    setSaving(false);

    if (!result.ok) {
      setFeedbackTone("error");
      if (result.errors) setErrors(result.errors);
      else setFeedback(result.reason ?? "Could not send this application.");
      return;
    }

    setErrors({});
    setValues(emptyValues);
    setFeedbackTone("success");
    setFeedback("Application sent. The Poster chooses one Tasker.");
  }

  function handleWithdraw(id: string) {
    if (!tasker) return;
    if (!window.confirm("Withdraw this application? You can apply again while the task is open.")) {
      return;
    }

    const result = withdraw(task, tasker, id);
    setFeedbackTone(result.ok ? "success" : "error");
    setFeedback(result.ok ? "Application withdrawn." : result.reason);
  }

  const isOwner =
    viewer.signedIn &&
    (task.poster === viewer.displayName ||
      (viewer.displayName === "TaskHive Member" && (task.poster === "Ana Reyes" || task.poster === "TaskHive Member")) ||
      (viewer.displayName === "Ana Reyes" && task.poster === "TaskHive Member"));

  if (isOwner) return null;
  if (!viewer.signedIn) return <GateNotice code="sign_in_required" />;
  if (viewer.denials.apply) return <GateNotice code={viewer.denials.apply} />;

  return (
    <Card>
      <CardContent className="grid gap-4 p-5">
        <PanelHeading
          badge={
            live && displayStatus ? (
              <Badge className={applicationStatusClass(displayStatus)}>
                {applicationStatusLabel(displayStatus)}
              </Badge>
            ) : undefined
          }
        >
          Your application
        </PanelHeading>

        {feedback ? <Notice tone={feedbackTone}>{feedback}</Notice> : null}

        {live ? (
          <div className="grid gap-3">
            <dl className="grid gap-1.5 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
              {live.amountCents !== null ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500 dark:text-zinc-400">
                    {live.kind === "bid" ? "Your bid" : "Listed price"}
                  </dt>
                  <dd className="font-semibold tabular-nums">
                    PHP {(live.amountCents / 100).toFixed(2)}
                  </dd>
                </div>
              ) : null}
              {live.estimatedTime ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500 dark:text-zinc-400">Estimated time</dt>
                  <dd>{live.estimatedTime}</dd>
                </div>
              ) : null}
            </dl>
            {displayStatus === "rejected" ? (
              <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                The Poster chose another Tasker. This task is no longer accepting
                applications.
              </p>
            ) : canWithdraw({
              applicationStatus: live.status,
              taskStatus: task.status,
            }).allowed ? (
              <Button
                onClick={() => handleWithdraw(live.id)}
                type="button"
                variant="outline"
              >
                Withdraw application
              </Button>
            ) : (
              <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                Applications are locked once the Poster starts hiring or the task closes.
              </p>
            )}
          </div>
        ) : (
          <>
            {canApply ? (
              <p className="text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                {kind === "bid"
                  ? "Send a bid with your price and a short message. The Poster selects one Tasker."
                  : `Request this task at the listed price of PHP ${task.budget.toFixed(2)}. The Poster selects one Tasker.`}
              </p>
            ) : null}

            {mine ? (
              <p className="rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
                Your last application is {applicationStatusLabel(mine.status).toLowerCase()}.
                {canApply ? " You can apply again while the task is open." : ""}
              </p>
            ) : null}

            {canApply ? (
              <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
                {kind === "bid" ? (
                  <label className="grid gap-1.5 text-sm font-medium">
                    Your bid (PHP)
                    <input
                      aria-invalid={errors.amount ? true : undefined}
                      className={inputClass}
                      inputMode="decimal"
                      min="0"
                      onChange={(event) => update("amount", event.target.value)}
                      placeholder="450"
                      step="0.01"
                      type="number"
                      value={values.amount}
                    />
                    {errors.amount ? (
                      <span className="text-xs text-[#a01a26] dark:text-[#F04452]">
                        {errors.amount}
                      </span>
                    ) : null}
                  </label>
                ) : null}

                <label className="grid gap-1.5 text-sm font-medium">
                  Message {kind === "request" ? "(optional)" : ""}
                  <textarea
                    aria-invalid={errors.message ? true : undefined}
                    className={textareaClass}
                    maxLength={500}
                    onChange={(event) => update("message", event.target.value)}
                    placeholder="Availability, experience, or a question"
                    value={values.message}
                  />
                  {errors.message ? (
                    <span className="text-xs text-[#a01a26] dark:text-[#F04452]">
                      {errors.message}
                    </span>
                  ) : null}
                </label>

                {kind === "bid" ? (
                  <label className="grid gap-1.5 text-sm font-medium">
                    Estimated time (optional)
                    <input
                      className={inputClass}
                      maxLength={60}
                      onChange={(event) => update("estimatedTime", event.target.value)}
                      placeholder="1 hour"
                      value={values.estimatedTime}
                    />
                  </label>
                ) : null}

                <Button className="w-full" disabled={saving} type="submit">
                  {saving ? "Sending…" : kind === "bid" ? "Send bid" : "Send request"}
                </Button>
                <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
                  Deadline: {task.deadline ? formatTaskDeadline(task.deadline) : "not set"}
                </p>
              </form>
            ) : null}
          </>
        )}

        {task.status !== "open" && task.status !== "draft" ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            This task is no longer accepting applications.
          </p>
        ) : expired ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            This task’s deadline has passed, so it is no longer accepting
            applications.
          </p>
        ) : null}

        <p className="text-xs leading-5 text-zinc-400 dark:text-zinc-500">
          Demo: applications are stored in this browser session. Selecting a Tasker and payment
          are not connected.
        </p>
      </CardContent>
    </Card>
  );
}

function PersistentTaskApplicationPanel({ task }: { task: TaskSummary }) {
  const { viewer } = useViewer();
  const [applications, setApplications] = useState<ApplicationView[]>([]);
  const [role, setRole] = useState<"poster" | "tasker" | null>(null);
  const [values, setValues] = useState<ApplicationFormValues>(emptyValues);
  const [errors, setErrors] = useState<ApplicationFormErrors>({});
  const [feedback, setFeedback] = useState("");
  const [feedbackTone, setFeedbackTone] = useState<FeedbackTone>("success");
  const [loading, setLoading] = useState(viewer.signedIn);
  const [saving, setSaving] = useState(false);
  const kind = kindForTask(task);

  useEffect(() => {
    if (!viewer.signedIn) return;
    const controller = new AbortController();
    void requestData<{ role: "poster" | "tasker"; applications: ApplicationView[] }>(
      `/api/tasks/${encodeURIComponent(task.id)}/bids`,
      { signal: controller.signal },
    )
      .then((result) => {
        setRole(result.role);
        setApplications(result.applications);
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setFeedbackTone("error");
          setFeedback(error instanceof Error ? error.message : "Could not load your application.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [task.id, viewer.signedIn]);

  const live = applications.find((application) =>
    application.status === "submitted" || application.status === "accepted",
  ) ?? null;
  const displayStatus = live
    ? displayApplicationStatus(live.status, task.status)
    : null;
  const lastApplication = applications[0] ?? null;
  const expired = deadlinePassed(task.deadline);
  const canApply = viewer.canApply && task.status === "open" && !expired && !live;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors = applicationFormErrors(values, kind);
    setErrors(nextErrors);
    setFeedback("");
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const path = `/api/tasks/${encodeURIComponent(task.id)}/${kind === "bid" ? "bids" : "requests"}`;
      const body = kind === "bid"
        ? { amountCents: budgetToCents(values.amount), message: values.message.trim(), estimatedTime: values.estimatedTime.trim() || undefined }
        : { message: values.message.trim() || undefined };
      await requestData<ApplicationView>(path, { method: "POST", body: JSON.stringify(body) });
      const result = await requestData<{ role: "poster" | "tasker"; applications: ApplicationView[] }>(
        `/api/tasks/${encodeURIComponent(task.id)}/bids`,
      );
      setRole(result.role);
      setApplications(result.applications);
      setValues(emptyValues);
      setFeedbackTone("success");
      setFeedback("Application sent. The Poster chooses one Tasker.");
    } catch (error) {
      setFeedbackTone("error");
      setFeedback(error instanceof Error ? error.message : "Could not send this application.");
    } finally {
      setSaving(false);
    }
  }

  async function handleWithdraw(id: string) {
    if (!window.confirm("Withdraw this application? You can apply again while the task is open.")) return;
    setFeedback("");
    try {
      await requestData(`/api/applications/${encodeURIComponent(id)}`, { method: "DELETE" });
      setApplications((current) => current.map((application) =>
        application.id === id ? { ...application, status: "withdrawn" } : application,
      ));
      setFeedbackTone("success");
      setFeedback("Application withdrawn.");
    } catch (error) {
      setFeedbackTone("error");
      setFeedback(error instanceof Error ? error.message : "Could not withdraw this application.");
    }
  }

  if (role === "poster") return null;
  if (!viewer.signedIn) return <GateNotice code="sign_in_required" />;
  if (viewer.denials.apply) return <GateNotice code={viewer.denials.apply} />;

  return (
    <Card>
      <CardContent className="grid gap-4 p-5">
        <PanelHeading
          badge={
            live && displayStatus ? (
              <Badge className={applicationStatusClass(displayStatus)}>
                {applicationStatusLabel(displayStatus)}
              </Badge>
            ) : undefined
          }
        >
          Your application
        </PanelHeading>

        {loading ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400" role="status">
            Loading your application…
          </p>
        ) : null}
        {feedback ? <Notice tone={feedbackTone}>{feedback}</Notice> : null}

        {live ? (
          <div className="grid gap-3">
            <dl className="grid gap-1.5 rounded-xl border border-zinc-200 p-4 text-sm dark:border-zinc-800">
              {live.amountCents !== null ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500 dark:text-zinc-400">
                    {live.kind === "bid" ? "Your bid" : "Listed price"}
                  </dt>
                  <dd className="font-semibold tabular-nums">
                    PHP {(live.amountCents / 100).toFixed(2)}
                  </dd>
                </div>
              ) : null}
              {live.estimatedTime ? (
                <div className="flex justify-between gap-4">
                  <dt className="text-zinc-500 dark:text-zinc-400">Estimated time</dt>
                  <dd>{live.estimatedTime}</dd>
                </div>
              ) : null}
            </dl>
            {displayStatus === "rejected" ? (
              <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                The Poster chose another Tasker. This task is no longer accepting
                applications.
              </p>
            ) : live.status === "submitted" && task.status === "open" ? (
              <Button onClick={() => void handleWithdraw(live.id)} type="button" variant="outline">
                Withdraw application
              </Button>
            ) : (
              <p className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                Applications are locked once the Poster starts hiring or the task closes.
              </p>
            )}
          </div>
        ) : (
          <>
            {canApply ? (
              <p className="text-sm leading-6 text-zinc-500 dark:text-zinc-400">
                {kind === "bid"
                  ? "Send a bid with your price and a short message. The Poster chooses one Tasker."
                  : `Request this task at the listed price of PHP ${task.budget.toFixed(2)}. The Poster chooses one Tasker.`}
              </p>
            ) : null}

            {lastApplication ? (
              <p className="rounded-lg bg-zinc-50 px-3 py-2 text-sm text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
                Your last application is {applicationStatusLabel(lastApplication.status).toLowerCase()}.
                {canApply ? " You can apply again while the task is open." : ""}
              </p>
            ) : null}

            {canApply ? (
              <form className="grid gap-4" noValidate onSubmit={(event) => void handleSubmit(event)}>
                {kind === "bid" ? (
                  <label className="grid gap-1.5 text-sm font-medium">
                    Your bid (PHP)
                    <input
                      aria-invalid={errors.amount ? true : undefined}
                      className={inputClass}
                      inputMode="decimal"
                      min="0"
                      onChange={(event) => setValues((current) => ({ ...current, amount: event.target.value }))}
                      placeholder="450"
                      step="0.01"
                      type="number"
                      value={values.amount}
                    />
                    {errors.amount ? (
                      <span className="text-xs text-[#a01a26] dark:text-[#F04452]">{errors.amount}</span>
                    ) : null}
                  </label>
                ) : null}

                <label className="grid gap-1.5 text-sm font-medium">
                  Message {kind === "request" ? "(optional)" : ""}
                  <textarea
                    aria-invalid={errors.message ? true : undefined}
                    className={textareaClass}
                    maxLength={500}
                    onChange={(event) => setValues((current) => ({ ...current, message: event.target.value }))}
                    placeholder="Availability, experience, or a question"
                    value={values.message}
                  />
                  {errors.message ? (
                    <span className="text-xs text-[#a01a26] dark:text-[#F04452]">{errors.message}</span>
                  ) : null}
                </label>

                {kind === "bid" ? (
                  <label className="grid gap-1.5 text-sm font-medium">
                    Estimated time (optional)
                    <input
                      className={inputClass}
                      maxLength={60}
                      onChange={(event) => setValues((current) => ({ ...current, estimatedTime: event.target.value }))}
                      placeholder="1 hour"
                      value={values.estimatedTime}
                    />
                  </label>
                ) : null}

                <Button className="w-full" disabled={saving || loading} type="submit">
                  {saving ? "Sending…" : kind === "bid" ? "Send bid" : "Send request"}
                </Button>
                <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
                  Deadline: {task.deadline ? formatTaskDeadline(task.deadline) : "not set"}
                </p>
              </form>
            ) : null}
          </>
        )}

        {task.status !== "open" ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            This task is no longer accepting applications.
          </p>
        ) : expired ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            This task’s deadline has passed, so it is no longer accepting
            applications.
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
