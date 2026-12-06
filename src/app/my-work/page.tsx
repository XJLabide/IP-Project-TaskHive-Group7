"use client";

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
  const description = summary.join(" · ") || "Manage your tasks, offers, and assignments.";

  return (
    <AppShell description={description} title="My Work">
      <div className="grid grid-cols-1 gap-6 sm:gap-8">
        <header className="border-b border-zinc-200 pb-4 dark:border-zinc-800 lg:hidden">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D19300] dark:text-[#FFD50D]">TaskHive workspace</p>
          <h1 className="mt-1 text-xl font-bold tracking-tight">My Work</h1>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
        </header>

        {state === "loading" ? <WorkLoading /> : null}
        {state === "error" ? <WorkError onRetry={work.retry} /> : null}
        {state === "empty" ? <WorkEmpty canPost={viewer.canPost} /> : null}

        {state === "ready" ? (
          hasWork ? (
            <div className="grid gap-6">
              <WorkAttention entries={attention} headingOutside />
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
