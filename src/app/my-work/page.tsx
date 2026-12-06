"use client";

import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { useMemo } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { PublicShell } from "@/components/layout/public-shell";
import { WorkActivity } from "@/components/dashboard/work-activity";
import { WorkAttention } from "@/components/dashboard/work-attention";
import { WorkInProgress } from "@/components/dashboard/work-in-progress";
import { WorkTasks } from "@/components/dashboard/work-tasks";
import {
  WorkEmpty,
  WorkError,
  WorkLoading,
  WorkSignedOut,
} from "@/components/dashboard/work-states";
import { useDemoDashboardData } from "@/components/dashboard/use-dashboard-data";
import { usePersistentDashboardData } from "@/components/dashboard/use-persistent-dashboard-data";
import { useViewer } from "@/components/viewer/viewer-provider";
import { Button } from "@/components/ui/button";
import { attentionEntries, summaryParts } from "@/lib/dashboard/work";
import type { DashboardData, DashboardViewState } from "@/lib/dashboard/data";
import type { ViewerSnapshot } from "@/lib/viewer/presentation";
import { shouldUseMarketplacePreview } from "@/lib/marketplace/preview";

type WorkData = {
  viewer: ViewerSnapshot;
  data: DashboardData;
  now: Date;
  state: DashboardViewState;
  retry?: () => void;
};

export default function MyWorkPage() {
  const { isPreview, viewer } = useViewer();

  if (!viewer.signedIn) {
    return (
      <PublicShell
        active={null}
        description=""
        title="My Work"
      >
        <WorkSignedOut />
      </PublicShell>
    );
  }

  return shouldUseMarketplacePreview(isPreview) ? (
    <DemoMyWorkPage />
  ) : (
    <PersistentMyWorkPage />
  );
}

function DemoMyWorkPage() {
  const work = useDemoDashboardData();
  return <MyWorkContent work={work} />;
}

function PersistentMyWorkPage() {
  const work = usePersistentDashboardData();
  return <MyWorkContent work={work} />;
}

function MyWorkContent({ work }: { work: WorkData }) {
  const { viewer, data, now, state } = work;
  const attention = useMemo(
    () =>
      attentionEntries({
        actions: data.actions,
        offers: data.awaitingReview,
        now,
      }),
    [data.actions, data.awaitingReview, now],
  );

  const summary = summaryParts({
    taskCount: data.postedTasks.length,
    awaitingReview: data.summary?.awaitingReview ?? 0,
    activeAssignments: data.summary?.activeAssignments ?? 0,
    paymentActions: data.summary?.paymentActions ?? 0,
  });

  const hasWork =
    data.postedTasks.length > 0 ||
    data.activeAssignments.length > 0 ||
    attention.length > 0;
  const hasActivity = data.activity.length > 0;

  return (
    <AppShell
      description=""
      showHeader={false}
      showMobilePrimaryAction={false}
      title="My Work"
    >
      <div className="grid gap-6 sm:gap-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-4xl">
              My Work
            </h1>
            {summary.length > 0 ? (
              <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
                {summary.join(" · ")}
              </p>
            ) : null}
          </div>
          {viewer.canPost ? (
            <Button asChild>
              <Link href="/tasks/new">
                <Plus aria-hidden="true" className="h-4 w-4" />
                Post a task
              </Link>
            </Button>
          ) : (
            <Button asChild variant="outline">
              <Link href="/tasks">
                Browse tasks
                <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </Button>
          )}
        </header>

        {state === "loading" ? <WorkLoading /> : null}
        {state === "error" ? <WorkError onRetry={work.retry} /> : null}
        {state === "empty" ? <WorkEmpty canPost={viewer.canPost} /> : null}

        {state === "ready" ? (
          hasWork ? (
            <div className="grid gap-6">
              <WorkAttention entries={attention} />
              <div
                className={
                  hasActivity
                    ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
                    : "grid gap-6"
                }
              >
                <div className="grid gap-6">
                  <WorkInProgress rows={data.activeAssignments} />
                  <WorkTasks actions={data.actions} rows={data.postedTasks} />
                </div>
                {hasActivity ? (
                  <aside aria-label="Recent activity">
                    <WorkActivity items={data.activity} />
                  </aside>
                ) : null}
              </div>
            </div>
          ) : hasActivity ? (
            <div className="max-w-3xl">
              <WorkActivity items={data.activity} />
            </div>
          ) : (
            <WorkEmpty canPost={viewer.canPost} />
          )
        ) : null}
      </div>
    </AppShell>
  );
}
