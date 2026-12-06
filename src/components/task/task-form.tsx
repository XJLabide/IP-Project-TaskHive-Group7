"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Globe2, HandCoins, MapPin, Tag } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { AddressAutocomplete } from "@/components/task/address-autocomplete";
import { BudgetField } from "@/components/task/form/budget-field";
import { CategoryPicker } from "@/components/task/form/category-picker";
import { ChoiceGroup } from "@/components/task/form/choice-group";
import { ComposerShell } from "@/components/task/form/composer-shell";
import { DeadlineField } from "@/components/task/form/deadline-field";
import { ErrorSummary, type ErrorItem } from "@/components/task/form/error-summary";
import { FieldError } from "@/components/task/form/field-error";
import {
  counterClass,
  fieldClass,
  helpClass,
  invalidFieldClass,
  textareaClass,
} from "@/components/task/form/field-styles";
import { PaymentEstimate } from "@/components/task/form/payment-estimate";
import { Readiness } from "@/components/task/form/readiness";
import { FormSection } from "@/components/task/form/section";
import { TaskPreview } from "@/components/task/form/task-preview";
import {
  LeafletLocationPicker,
  PHILIPPINES_MAP_CENTER,
} from "@/components/task/leaflet-location-picker";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { useMockTasks, type Task } from "@/lib/mock-task-store";
import { useViewer } from "@/components/viewer/viewer-provider";
import { cn } from "@/lib/utils";
import { isCoordinates, type Coordinates } from "@/lib/tasks/location";
import type { FulfillmentMode, HiringMode } from "@/lib/tasks/policy";
import { budgetAmount, toPreviewTask } from "@/lib/tasks/preview";
import {
  categoryOptions,
  emptyTaskForm,
  materialEditNotice,
  taskFieldLabels,
  taskFormErrors,
  toTaskFields,
  toTaskFormValues,
  type TaskFormValues,
} from "@/lib/tasks/ui";
import {
  hasTaskErrors,
  type TaskField,
  type TaskFieldErrors,
} from "@/lib/tasks/validation";
import type { TaskWriteResult, TaskSummary } from "@/lib/tasks/types";
import { requestData, MarketplaceApiError } from "@/lib/marketplace/http";
import { shouldUseMarketplacePreview } from "@/lib/marketplace/preview";

const FIELD_IDS: Record<TaskField, string> = {
  title: "task-title",
  description: "task-description",
  category: "task-category",
  budgetCents: "task-budget",
  deadline: "task-deadline",
  fulfillmentMode: "task-fulfillment",
  hiringMode: "task-hiring",
  locationLabel: "task-location",
  addressLine: "task-exact-address",
  latitude: "task-latitude",
  longitude: "task-latitude",
};

/** Order used when moving focus to the first thing that needs attention. */
const errorOrder: TaskField[] = [
  "title",
  "category",
  "description",
  "deadline",
  "budgetCents",
  "fulfillmentMode",
  "hiringMode",
  "locationLabel",
  "latitude",
  "addressLine",
];

const fulfillmentOptions: Array<{
  value: FulfillmentMode;
  label: string;
  detail: string;
  icon: typeof MapPin;
}> = [
  {
    value: "local",
    label: "Local",
    detail: "The Tasker travels to a service location.",
    icon: MapPin,
  },
  {
    value: "remote",
    label: "Remote",
    detail: "The work is completed online.",
    icon: Globe2,
  },
];

const hiringOptions: Array<{
  value: HiringMode;
  label: string;
  detail: string;
  icon: typeof MapPin;
}> = [
  {
    value: "bidding",
    label: "Bidding",
    detail: "Taskers send offers and you choose one.",
    icon: HandCoins,
  },
  {
    value: "fixed_price",
    label: "Fixed price",
    detail: "Taskers request the price you set.",
    icon: Tag,
  },
];

export function TaskForm(props: { mode: "create" | "edit"; taskId?: string }) {
  const { isPreview } = useViewer();
  return shouldUseMarketplacePreview(isPreview)
    ? <DemoTaskForm {...props} />
    : <PersistentTaskForm key={`${props.mode}:${props.taskId ?? "new"}`} {...props} />;
}

function DemoTaskForm({ mode, taskId }: { mode: "create" | "edit"; taskId?: string }) {
  const { tasks, ready, createTask, updateTask } = useMockTasks();
  const { viewer } = useViewer();
  const task = mode === "edit" ? tasks.find((item) => item.id === taskId) : undefined;

  if (!ready) {
    return <TaskFormLoading title={mode === "create" ? "Create task" : "Edit task"} description="Loading this browser session’s tasks." />;
  }

  if (mode === "edit" && !task) {
    return (
      <TaskFormState
        action={{ href: "/tasks", label: "Back to Browse Tasks" }}
        description="This task is not available in this browser session."
        message="The task may have been deleted or this browser session may have been cleared."
        title="Task not found"
      />
    );
  }

  if (mode === "edit" && task?.status === "cancelled") {
    return (
      <TaskFormState
        action={{ href: `/tasks/${task.id}`, label: "View task history" }}
        description="Cancelled tasks are retained in history."
        message="Cancelled tasks cannot be edited. Their applications and history stay available."
        title="Task cancelled"
      />
    );
  }

  return (
    <TaskFormFields
      key={taskId ?? "new-task"}
      mode={mode}
      task={task}
      taskId={taskId}
      persistTask={async (fields, publish) => mode === "edit" && taskId
        ? updateTask(taskId, fields, { publish })
        : createTask(fields, publish, { poster: viewer.displayName ?? "You" })}
    />
  );
}

function PersistentTaskForm({ mode, taskId }: { mode: "create" | "edit"; taskId?: string }) {
  const [task, setTask] = useState<TaskSummary | undefined>();
  const [loading, setLoading] = useState(mode === "edit");
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    if (mode !== "edit" || !taskId) return;
    const controller = new AbortController();

    void requestData<TaskSummary[]>("/api/tasks/mine", { signal: controller.signal })
      .then((tasks) => {
        const ownedTask = tasks.find((item) => item.id === taskId);
        if (ownedTask) setTask(ownedTask);
        else setLoadError("This task is not available in your account.");
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(error instanceof Error ? error.message : "Could not load this task.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [mode, taskId]);

  if (loading) {
    return <TaskFormLoading description="Loading your saved task." title="Edit task" />;
  }

  if (loadError || (mode === "edit" && !task)) {
    return (
      <TaskFormState
        action={{ href: "/tasks", label: "Back to Browse Tasks" }}
        description="Only your account can edit this task."
        message={loadError || "This task is not available in your account."}
        title="Task not found"
      />
    );
  }

  if (mode === "edit" && task && task.status !== "draft" && task.status !== "open") {
    return (
      <TaskFormState
        action={{ href: `/tasks/${task.id}`, label: "View task" }}
        description="This task has moved beyond editing."
        message={`Task status is ${task.status.replaceAll("_", " ")}. Only drafts and open tasks can be edited.`}
        title="Task cannot be edited"
      />
    );
  }

  return (
    <TaskFormFields
      key={taskId ?? "new-task"}
      mode={mode}
      task={task}
      taskId={taskId}
      persistTask={async (fields, publish) => {
        try {
          const path = mode === "edit" && taskId
            ? `/api/tasks/${encodeURIComponent(taskId)}`
            : "/api/tasks";
          const data = await requestData<{ id: string; status: TaskSummary["status"]; clearedApplications?: number }>(path, {
            method: mode === "edit" ? "PATCH" : "POST",
            body: JSON.stringify({ ...fields, publish }),
          });
          return { ok: true, taskId: data.id, status: data.status, clearedApplications: data.clearedApplications };
        } catch (error) {
          const details = error instanceof MarketplaceApiError ? error.details : {};
          const errors = details.errors && typeof details.errors === "object"
            ? details.errors as TaskFieldErrors
            : undefined;
          return {
            ok: false,
            reason: error instanceof Error ? error.message : "Could not save the task.",
            errors,
          };
        }
      }}
    />
  );
}

function TaskFormFields({
  mode,
  task,
  taskId,
  persistTask,
}: {
  mode: "create" | "edit";
  task?: Task;
  taskId?: string;
  persistTask: (fields: ReturnType<typeof toTaskFields>, publish: boolean) => Promise<TaskWriteResult>;
}) {
  const router = useRouter();
  const { isPreview } = useViewer();
  const [form, setForm] = useState<TaskFormValues>(() =>
    task ? toTaskFormValues(task) : emptyTaskForm(),
  );
  const [initialSnapshot] = useState(() =>
    JSON.stringify(task ? toTaskFormValues(task) : emptyTaskForm()),
  );
  const [errors, setErrors] = useState<TaskFieldErrors>({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const isOpen = task?.status === "open";
  const isDraft = task?.status === "draft" || !task;
  const applications = task?.applications ?? 0;
  const dirty = JSON.stringify(form) !== initialSnapshot;
  const isPreviewMode = shouldUseMarketplacePreview(isPreview);

  const materialNotice = useMemo(
    () =>
      task && isOpen ? materialEditNotice(task, form, applications) : null,
    [applications, form, isOpen, task],
  );

  const categories = categoryOptions(form.fulfillmentMode);
  const budget = budgetAmount(form.budget);
  const previewTask = useMemo(() => toPreviewTask(form), [form]);
  const hasMapPin = isCoordinates({ latitude: form.latitude, longitude: form.longitude });
  const mapError = form.fulfillmentMode === "local" && !hasMapPin ? errors.latitude : undefined;

  const errorItems = useMemo<ErrorItem[]>(() => {
    const items: ErrorItem[] = [];

    for (const field of errorOrder) {
      if (field === "latitude") {
        if (
          form.fulfillmentMode === "local" &&
          !hasMapPin &&
          (errors.latitude || errors.longitude)
        ) {
          items.push({
            field: "latitude",
            label: taskFieldLabels.latitude,
            message: (errors.latitude ?? errors.longitude) as string,
          });
        }
        continue;
      }

      if (errors[field]) {
        items.push({
          field,
          label: taskFieldLabels[field],
          message: errors[field] as string,
        });
      }
    }

    return items;
  }, [errors, form.fulfillmentMode, hasMapPin]);

  // Warn before a full page unload discards unsaved edits.
  useEffect(() => {
    if (!dirty || saving) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty, saving]);

  function updateField<Key extends keyof TaskFormValues>(
    key: Key,
    value: TaskFormValues[Key],
  ) {
    setForm((current) => {
      const next = { ...current, [key]: value };

      if (key === "fulfillmentMode") {
        const fulfillment = value as FulfillmentMode;
        const available = categoryOptions(fulfillment);
        if (!available.some((category) => category.label === current.category)) {
          next.category = available[0]?.label ?? "";
        }
        if (fulfillment === "remote") {
          next.location = "";
          next.address = "";
          next.latitude = null;
          next.longitude = null;
        }
      }

      return next;
    });
  }

  function selectTaskLocation(coordinates: Coordinates) {
    setForm((current) => ({
      ...current,
      latitude: coordinates.latitude,
      longitude: coordinates.longitude,
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.latitude;
      delete next.longitude;
      return next;
    });
  }

  function focusField(field: TaskField) {
    const element = document.getElementById(FIELD_IDS[field]);
    if (!element) return;
    element.scrollIntoView({ behavior: "smooth", block: "center" });
    element.focus({ preventScroll: true });
  }

  function focusFirstError(next: TaskFieldErrors) {
    const field = errorOrder.find((key) => next[key]);
    if (!field) return;
    window.requestAnimationFrame(() => focusField(field));
  }

  async function save(publish: boolean) {
    setFormError("");
    setErrors({});

    const nextErrors = taskFormErrors(form, { publish });
    if (hasTaskErrors(nextErrors)) {
      setErrors(nextErrors);
      focusFirstError(nextErrors);
      return;
    }

    if (!publish && materialNotice) {
      const confirmed = window.confirm(
        `${materialNotice.message}\n\nSave this change anyway?`,
      );
      if (!confirmed) return;
    }

    setSaving(true);
    let result: TaskWriteResult;
    try {
      result = await persistTask(toTaskFields(form), publish);
    } catch (error) {
      setSaving(false);
      setFormError(error instanceof Error ? error.message : "Could not save the task.");
      return;
    }

    if (!result.ok) {
      setSaving(false);
      if (result.errors) {
        setErrors(result.errors);
        focusFirstError(result.errors);
      } else {
        setFormError(result.reason ?? "Could not save the task.");
      }
      return;
    }

    const cleared = result.clearedApplications ?? 0;
    // The persistent API invalidates applications server-side as one transaction.
    const notice = publish
      ? "Task published."
      : mode === "edit"
        ? "Task changes saved."
        : "Draft saved.";
    const params = new URLSearchParams({
      notice,
      ...(cleared > 0 ? { cleared: String(cleared) } : {}),
    });

    router.push(`/tasks/${result.taskId}?${params.toString()}`);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save(false);
  }

  const rail = (
    <>
      <TaskPreview task={previewTask} />
      <PaymentEstimate budget={budget} hiringMode={form.hiringMode} />
      <Readiness values={form} />
    </>
  );

  return (
    <AppShell
      description=""
      showHeader={false}
      showMobilePrimaryAction={false}
      title={mode === "create" ? "Create task" : "Edit task"}
    >
      <div className="grid gap-6">
        <header className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D19300] dark:text-[#FFD50D]">
            {mode === "create" ? "Post a task" : isDraft ? "Edit draft" : "Edit task"}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
            {mode === "create" ? "Create task" : "Edit task"}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-500 dark:text-zinc-400">
            {mode === "create"
              ? "Post a local or remote task for people in your community."
              : "Update the details for this task."}
          </p>
        </header>

        <ComposerShell rail={rail}>
          <details className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 xl:hidden">
            <summary className="cursor-pointer text-sm font-semibold">
              Preview, estimate, and publishing checklist
            </summary>
            <div className="mt-4 grid gap-4">
              {rail}
            </div>
          </details>

          <form className="grid gap-4" noValidate onSubmit={handleSubmit}>
            {isPreviewMode ? (
              <Notice tone="info">
                Preview changes stay in this browser session. Nothing is saved to
                an account.
              </Notice>
            ) : null}

            {isOpen ? (
              <Notice tone="info">
                This task is published. Changing a material detail resets pending
                applications and notifies those Taskers.
              </Notice>
            ) : null}

            {materialNotice ? (
              <Notice tone="warning">
                <p className="font-semibold">This edit resets applications</p>
                <p className="mt-1">{materialNotice.message}</p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  You will be asked to confirm before saving.
                </p>
              </Notice>
            ) : null}

            <ErrorSummary items={errorItems} onJump={focusField} />

            {formError ? <Notice tone="error">{formError}</Notice> : null}

            <FormSection
              hint="Fulfillment and hiring are separate choices."
              index={1}
              title="How the work happens"
            >
              <div className="grid gap-6">
                <ChoiceGroup
                  id={FIELD_IDS.fulfillmentMode}
                  legend="Where the work happens"
                  name="fulfillmentMode"
                  onChange={(value) => updateField("fulfillmentMode", value)}
                  options={fulfillmentOptions}
                  value={form.fulfillmentMode}
                />
                <ChoiceGroup
                  id={FIELD_IDS.hiringMode}
                  legend="How you hire"
                  name="hiringMode"
                  onChange={(value) => updateField("hiringMode", value)}
                  options={hiringOptions}
                  value={form.hiringMode}
                />
              </div>
            </FormSection>

            <FormSection
              hint="A clear title and description help Taskers decide whether to apply."
              index={2}
              title="The task"
            >
              <div className="grid gap-5">
                <CategoryPicker
                  categories={categories}
                  error={errors.category}
                  id={FIELD_IDS.category}
                  onChange={(label) => updateField("category", label)}
                  value={form.category}
                />

                <label className="grid gap-2 text-sm font-semibold">
                  <span className="flex items-center justify-between gap-2">
                    <span>Task title</span>
                    <span className={counterClass}>{form.title.length}/100</span>
                  </span>
                  <input
                    aria-describedby={errors.title ? "task-title-error" : undefined}
                    aria-invalid={errors.title ? true : undefined}
                    autoComplete="off"
                    className={cn(fieldClass, errors.title && invalidFieldClass)}
                    id={FIELD_IDS.title}
                    maxLength={100}
                    onChange={(event) => updateField("title", event.target.value)}
                    placeholder="Pick up groceries"
                    value={form.title}
                  />
                  {errors.title ? <FieldError id="task-title-error" message={errors.title} /> : null}
                </label>

                <label className="grid gap-2 text-sm font-semibold">
                  <span className="flex items-center justify-between gap-2">
                    <span>Description</span>
                    <span className={counterClass}>{form.description.length}/2000</span>
                  </span>
                  <textarea
                    aria-describedby={errors.description ? "task-description-error" : undefined}
                    aria-invalid={errors.description ? true : undefined}
                    className={cn(textareaClass, errors.description && invalidFieldClass)}
                    id={FIELD_IDS.description}
                    maxLength={2000}
                    onChange={(event) => updateField("description", event.target.value)}
                    placeholder="Describe the task, deliverables, and anything the Tasker should know."
                    value={form.description}
                  />
                  {errors.description ? (
                    <FieldError id="task-description-error" message={errors.description} />
                  ) : null}
                </label>
              </div>
            </FormSection>

            <FormSection
              hint="Deadlines use Philippines time. You can save a draft at any point."
              index={3}
              title="Schedule and budget"
            >
              <div className="grid gap-5 md:grid-cols-2">
                <DeadlineField
                  error={errors.deadline}
                  hintId="task-deadline-help"
                  id={FIELD_IDS.deadline}
                  onChange={(value) => updateField("deadline", value)}
                  value={form.deadline}
                />
                <BudgetField
                  error={errors.budgetCents}
                  helpId="task-budget-help"
                  id={FIELD_IDS.budgetCents}
                  label={form.hiringMode === "bidding" ? "Budget (PHP)" : "Price (PHP)"}
                  onChange={(value) => updateField("budget", value)}
                  value={form.budget}
                />
              </div>
            </FormSection>

            <FormSection
              hint={
                form.fulfillmentMode === "local"
                  ? "Taskers see the approximate area before hire. The exact address stays private until payment succeeds."
                  : "Remote work needs no service location."
              }
              index={4}
              title={
                form.fulfillmentMode === "local"
                  ? "Where the work happens"
                  : "No service location needed"
              }
            >
              {form.fulfillmentMode === "local" ? (
                <div className="grid gap-5">
                  <label className="grid gap-2 text-sm font-semibold">
                    Approximate area
                    <span
                      className={cn(
                        "flex items-center gap-2 rounded-xl border bg-white px-3 focus-within:ring-2 focus-within:ring-[#FFC800]/25 dark:bg-zinc-900",
                        errors.locationLabel
                          ? invalidFieldClass
                          : "border-zinc-200 focus-within:border-[#D19300] dark:border-zinc-700 dark:focus-within:border-[#FFD50D]",
                      )}
                    >
                      <MapPin
                        aria-hidden="true"
                        className="h-4 w-4 shrink-0 text-[#D19300] dark:text-[#FFD50D]"
                      />
                      <input
                        aria-describedby={
                          errors.locationLabel ? "task-location-error" : "task-location-help"
                        }
                        aria-invalid={errors.locationLabel ? true : undefined}
                        className="h-11 min-w-0 flex-1 bg-transparent text-sm font-normal outline-none placeholder:text-zinc-400"
                        id={FIELD_IDS.locationLabel}
                        onChange={(event) => updateField("location", event.target.value)}
                        placeholder="Neighborhood or pickup area"
                        value={form.location}
                      />
                    </span>
                    {errors.locationLabel ? (
                      <FieldError id="task-location-error" message={errors.locationLabel} />
                    ) : (
                      <span className={helpClass} id="task-location-help">
                        Taskers see this before hire. Share the exact address after hiring.
                      </span>
                    )}
                  </label>

                  <div className="grid gap-2">
                    <p className="text-sm font-semibold" id="task-map-label">
                      Approximate service point
                    </p>
                    <p className={helpClass}>
                      Choosing an exact address below places the pin here. Taskers
                      see only an approximate point before hire.
                    </p>
                    <div
                      className="relative z-0 scroll-mt-24 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D]"
                      id={FIELD_IDS.latitude}
                      tabIndex={-1}
                    >
                      <LeafletLocationPicker
                        center={
                          form.latitude !== null && form.longitude !== null
                            ? { latitude: form.latitude, longitude: form.longitude }
                            : PHILIPPINES_MAP_CENTER
                        }
                        label="Choose the approximate task service point"
                        onSelect={selectTaskLocation}
                        selected={
                          form.latitude !== null && form.longitude !== null
                            ? { latitude: form.latitude, longitude: form.longitude }
                            : null
                        }
                        zoom={form.latitude !== null && form.longitude !== null ? 14 : 6}
                      />
                    </div>
                    {mapError ? <FieldError id="task-map-error" message={mapError} /> : null}
                  </div>

                  <div className="grid gap-2 text-sm font-semibold">
                    <label htmlFor="task-exact-address">Exact address</label>
                    <AddressAutocomplete
                      describedBy={
                        errors.addressLine ? "task-address-error" : "task-address-help"
                      }
                      invalid={Boolean(errors.addressLine)}
                      onChange={(value) => updateField("address", value)}
                      onSelect={selectTaskLocation}
                      value={form.address}
                    />
                    {errors.addressLine ? (
                      <FieldError id="task-address-error" message={errors.addressLine} />
                    ) : (
                      <span className={helpClass} id="task-address-help">
                        Choose a suggested address to set the pin automatically, or
                        place it yourself on the map. The exact address stays hidden
                        until payment succeeds and the assignment is active. Address
                        searches go to Photon, which uses OpenStreetMap data.
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <p className="flex gap-3 rounded-xl bg-zinc-50 p-3 text-sm leading-6 text-zinc-600 dark:bg-zinc-800/60 dark:text-zinc-300">
                  <Globe2
                    aria-hidden="true"
                    className="mt-0.5 h-4 w-4 shrink-0 text-[#D19300] dark:text-[#FFD50D]"
                  />
                  Remote tasks are completed online, so no service location is
                  needed.
                </p>
              )}
            </FormSection>

            <div className="sticky bottom-0 z-20 rounded-2xl border border-zinc-200 bg-white/95 p-3 shadow-[0_-8px_24px_rgba(24,24,27,0.06)] backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/95 dark:shadow-[0_-8px_24px_rgba(0,0,0,0.4)] sm:p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p
                  aria-live="polite"
                  className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
                >
                  {saving
                    ? "Saving…"
                    : dirty
                      ? "Unsaved changes"
                      : mode === "edit"
                        ? "All changes saved"
                        : "Nothing saved yet"}
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button asChild variant="outline">
                    <Link href={mode === "edit" && taskId ? `/tasks/${taskId}` : "/tasks"}>
                      Cancel
                    </Link>
                  </Button>
                  <Button disabled={saving} type="submit" variant={isDraft ? "outline" : "default"}>
                    {saving ? "Saving…" : isDraft ? "Save draft" : "Save changes"}
                  </Button>
                  {isDraft ? (
                    <Button disabled={saving} onClick={() => void save(true)} type="button">
                      {saving ? "Publishing…" : "Publish task"}
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </form>
        </ComposerShell>
      </div>
    </AppShell>
  );
}

function TaskFormLoading({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <AppShell description={description} title={title}>
      <div className="grid gap-6">
        <div className="grid gap-2">
          <div className="h-9 w-56 animate-pulse rounded-xl bg-zinc-200 dark:bg-zinc-800" />
          <div className="h-4 w-80 max-w-full animate-pulse rounded bg-zinc-200/70 dark:bg-zinc-800/70" />
        </div>
        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="grid gap-4">
            {[0, 1, 2, 3].map((index) => (
              <div
                className="h-40 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70"
                key={index}
              />
            ))}
          </div>
          <div className="hidden h-96 animate-pulse rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/70 xl:block" />
        </div>
      </div>
    </AppShell>
  );
}

function TaskFormState({
  title,
  description,
  message,
  action,
}: {
  title: string;
  description: string;
  message: string;
  action: { href: string; label: string };
}) {
  return (
    <AppShell description={description} title={title}>
      <Card className="max-w-2xl">
        <CardContent className="grid gap-4 p-6">
          <Notice tone="warning">{message}</Notice>
          <Button asChild className="w-fit">
            <Link href={action.href}>{action.label}</Link>
          </Button>
        </CardContent>
      </Card>
    </AppShell>
  );
}
