"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useViewer } from "@/components/viewer/viewer-provider";
import { bidRangeLabel } from "@/lib/applications/summary";
import {
  applicationCounts,
  applicationFilterOptions,
  applicationMatchesFilter,
  displayApplicationStatus,
  type ApplicationFilterId,
} from "@/lib/applications/ui";
import { shouldUseMarketplacePreview } from "@/lib/marketplace/preview";
import { ApplicationFilters } from "./application-filters";
import { ApplicationRow } from "./application-row";
import {
  ApplicationsEmpty,
  ApplicationsFilteredEmpty,
  ApplicationsLoadError,
  ApplicationsLoading,
  ApplicationsSignedOut,
} from "./application-states";
import { ApplicationSummary } from "./application-summary";
import { WithdrawDialog } from "./withdraw-dialog";
import {
  useDemoApplications,
  usePersistentApplications,
  type MyApplicationRow,
  type MyApplicationsController,
} from "./use-my-applications";

const pageDescription =
  "Every bid and fixed-price request you have sent, with its current state.";

export function ApplicationTracker() {
  const { isPreview, viewer } = useViewer();

  return (
    <AppShell
      description={pageDescription}
      showHeader={false}
      showMobilePrimaryAction={false}
      title="My applications"
    >
      {!viewer.signedIn ? (
        <div className="grid gap-6 sm:gap-8">
          <PageHeader description={pageDescription} title="My applications" />
          <ApplicationsSignedOut />
        </div>
      ) : shouldUseMarketplacePreview(isPreview) ? (
        <DemoApplicationsPage />
      ) : (
        <PersistentApplicationsPage />
      )}
    </AppShell>
  );
}

function DemoApplicationsPage() {
  const controller = useDemoApplications();
  return <ApplicationsContent controller={controller} />;
}

function PersistentApplicationsPage() {
  const controller = usePersistentApplications();
  return <ApplicationsContent controller={controller} />;
}

function PageHeader({
  title,
  description,
  summary,
  action,
}: {
  title: string;
  description: string;
  summary?: string;
  action?: React.ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          {summary ?? description}
        </p>
      </div>
      {action}
    </header>
  );
}

function ApplicationsContent({
  controller,
}: {
  controller: MyApplicationsController;
}) {
  const [filter, setFilter] = useState<ApplicationFilterId>("all");
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error";
    message: string;
  } | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<MyApplicationRow | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const rows = useMemo(
    () =>
      controller.rows.map((row) => ({
        ...row,
        status: displayApplicationStatus(row.status, row.taskStatus),
      })),
    [controller.rows],
  );
  const counts = useMemo(() => applicationCounts(rows), [rows]);
  const bidRange = useMemo(() => bidRangeLabel(rows), [rows]);
  const visible = useMemo(
    () => rows.filter((row) => applicationMatchesFilter(row.status, filter)),
    [rows, filter],
  );

  const summary = [
    counts.applied > 0 ? `${counts.applied} applied` : null,
    counts.selected > 0 ? `${counts.selected} selected` : null,
    counts.closed > 0 ? `${counts.closed} closed` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const filterLabel =
    applicationFilterOptions.find((option) => option.id === filter)?.label ?? "matching";

  async function handleConfirmWithdraw() {
    if (!withdrawTarget || withdrawing) return;

    setWithdrawing(true);
    const outcome = await controller.withdraw(withdrawTarget);
    setWithdrawing(false);
    setWithdrawTarget(null);
    setFeedback({ tone: outcome.ok ? "success" : "error", message: outcome.message });
  }

  if (controller.status === "signed_out") {
    return (
      <div className="grid gap-6 sm:gap-8">
        <PageHeader description={pageDescription} title="My applications" />
        <ApplicationsSignedOut />
      </div>
    );
  }

  return (
    <div className="grid gap-6 sm:gap-8">
      <PageHeader
        action={
          <Button asChild variant="outline">
            <Link href="/tasks">
              Browse open tasks
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          </Button>
        }
        description={pageDescription}
        summary={summary || undefined}
        title="My applications"
      />

      {controller.status === "loading" ? <ApplicationsLoading /> : null}

      {controller.status === "error" ? (
        <ApplicationsLoadError message={controller.loadError} onRetry={controller.retry} />
      ) : null}

      {controller.status === "ready" ? (
        counts.total === 0 ? (
          <ApplicationsEmpty />
        ) : (
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
            <div className="grid gap-4">
              <ApplicationFilters counts={counts} onChange={setFilter} value={filter} />

              <p aria-live="polite" className="sr-only">
                Showing {visible.length} of {counts.total} applications.
              </p>

              {feedback ? <Notice tone={feedback.tone}>{feedback.message}</Notice> : null}

              {visible.length === 0 ? (
                <ApplicationsFilteredEmpty
                  filterLabel={filterLabel}
                  onShowAll={() => setFilter("all")}
                />
              ) : (
                <ul
                  aria-label="Your applications"
                  className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  {visible.map((application) => (
                    <ApplicationRow
                      application={application}
                      key={application.id}
                      onWithdraw={setWithdrawTarget}
                    />
                  ))}
                </ul>
              )}
            </div>

            <ApplicationSummary bidRange={bidRange} counts={counts} />
          </div>
        )
      ) : null}

      <WithdrawDialog
        busy={withdrawing}
        onCancel={() => {
          if (!withdrawing) setWithdrawTarget(null);
        }}
        onConfirm={() => void handleConfirmWithdraw()}
        open={withdrawTarget !== null}
        taskTitle={withdrawTarget?.taskTitle ?? null}
      />
    </div>
  );
}
