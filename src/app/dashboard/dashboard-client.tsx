"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  ClipboardList,
  Inbox,
  MessageSquare,
  Wallet,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useViewer } from "@/components/viewer/viewer-provider";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { DashboardStats, type DashboardStat } from "@/components/dashboard/dashboard-stats";
import { GettingStarted } from "@/components/dashboard/getting-started";
import { MessagesCard } from "@/components/dashboard/messages-card";
import { MoneyCard } from "@/components/dashboard/money-card";
import { TaskFeedEmpty } from "@/components/dashboard/task-feed-empty";
import { useUnreadMessages } from "@/components/dashboard/use-unread-messages";
import { WorkActivity } from "@/components/dashboard/work-activity";
import { WorkAttention } from "@/components/dashboard/work-attention";
import { WorkOverview } from "@/components/dashboard/work-overview";
import { useDemoDashboardData } from "@/components/dashboard/use-dashboard-data";
import { usePersistentDashboardData } from "@/components/dashboard/use-persistent-dashboard-data";
import {
  mergeWorkRows,
  statusLine,
  viewerStats,
} from "@/lib/dashboard/dashboard-view";
import type { DashboardData, DashboardViewState } from "@/lib/dashboard/data";
import { attentionEntries } from "@/lib/dashboard/work";
import { shouldUseMarketplacePreview } from "@/lib/marketplace/preview";
import type { ViewerSnapshot } from "@/lib/viewer/presentation";

type DashboardSource = {
  viewer: ViewerSnapshot;
  data: DashboardData;
  now: Date;
  state: DashboardViewState;
  retry?: () => void;
};

export default function DashboardClient() {
  const { isPreview } = useViewer();
  return shouldUseMarketplacePreview(isPreview)
    ? <DemoDashboard />
    : <PersistentDashboard />;
}

function DemoDashboard() {
  return <DashboardContent demo source={useDemoDashboardData()} />;
}

function PersistentDashboard() {
  return <DashboardContent source={usePersistentDashboardData()} />;
}

function DashboardContent({ source, demo = false }: { source: DashboardSource; demo?: boolean }) {
  const { viewer, data: dashboard, now, state } = source;
  const unread = useUnreadMessages({ enabled: !demo && viewer.signedIn });

  const attention = useMemo(
    () =>
      attentionEntries({
        actions: dashboard.actions,
        offers: dashboard.awaitingReview,
        now,
      }),
    [dashboard.actions, dashboard.awaitingReview, now],
  );

  const rows = useMemo(
    () =>
      mergeWorkRows({
        tasks: dashboard.postedTasks,
        assignments: dashboard.activeAssignments,
        actions: dashboard.actions,
      }),
    [dashboard.postedTasks, dashboard.activeAssignments, dashboard.actions],
  );

  const stats = useMemo(
    () =>
      viewerStats({
        tasks: dashboard.postedTasks,
        assignments: dashboard.activeAssignments,
        actions: dashboard.actions,
        awaitingReview: dashboard.awaitingReview,
        activity: dashboard.activity,
      }),
    [
      dashboard.postedTasks,
      dashboard.activeAssignments,
      dashboard.actions,
      dashboard.awaitingReview,
      dashboard.activity,
    ],
  );

  const messages = useMemo(
    () => dashboard.activity.filter((item) => item.kind === "message").slice(0, 3),
    [dashboard.activity],
  );
  const recentActivity = useMemo(
    () => dashboard.activity.filter((item) => item.kind !== "message").slice(0, 3),
    [dashboard.activity],
  );

  const unreadValue = unread.count === null ? "—" : String(unread.count);
  const unreadDetail =
    unread.state === "error"
      ? "Couldn't load — retry in messages"
      : unread.state === "loading"
        ? "Checking your inbox"
        : "Messages that need a reply";

  const statItems: DashboardStat[] = [
    {
      id: "active",
      label: "Active work",
      value: String(stats.activeWork),
      detail: stats.activeDetail,
      href: "#your-work",
      icon: ClipboardList,
    },
    {
      id: "review",
      label: stats.needsReview.label,
      value: String(stats.needsReview.count),
      detail: stats.needsReview.detail,
      href: stats.needsReview.href,
      icon: Inbox,
      emphasis: stats.needsReview.count > 0,
    },
    {
      id: "money",
      label: stats.money.label,
      value: stats.money.value,
      detail: stats.money.detail,
      href: stats.money.href,
      icon: Wallet,
      emphasis: stats.money.emphasis,
    },
    {
      id: "messages",
      label: "Unread messages",
      value: unreadValue,
      detail: unreadDetail,
      href: "/notifications",
      icon: MessageSquare,
      emphasis: (unread.count ?? 0) > 0,
    },
  ];

  const headerStatus =
    state === "ready"
      ? statusLine(stats)
      : state === "empty"
        ? "Start by posting a task or browsing work nearby."
        : "Your tasks, offers, and messages in one place.";

  return (
    <AppShell
      description="Your tasks, applications, messages, and earnings in one place."
      showHeader={false}
      showMobilePrimaryAction={false}
      title="Dashboard"
    >
      <div className="grid gap-6 sm:gap-8">
        <DashboardHeader
          canPost={viewer.canPost}
          displayName={viewer.displayName}
          status={headerStatus}
        />

        <GettingStarted viewer={viewer} />

        {state === "loading" ? <DashboardSkeleton /> : null}

        {state === "error" ? (
          <Notice tone="error">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p>Your dashboard could not load. Check your connection and try again.</p>
              <Button
                onClick={() =>
                  source.retry ? source.retry() : window.location.reload()
                }
                size="sm"
                type="button"
                variant="outline"
              >
                Try again
              </Button>
            </div>
          </Notice>
        ) : null}

        {state === "empty" ? (
          <TaskFeedEmpty hasAnyActivity={false} role="all" viewer={viewer} />
        ) : null}

        {state === "ready" ? (
          <>
            <DashboardStats stats={statItems} />

            {attention.length > 0 ? (
              <div className="grid gap-2">
                <WorkAttention entries={attention.slice(0, 3)} />
                {attention.length > 3 ? (
                  <Link
                    className="inline-flex items-center gap-1 justify-self-end text-sm font-semibold text-zinc-700 underline-offset-4 hover:text-[#D19300] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-300 dark:hover:text-[#FFD50D]"
                    href="/my-work#attention"
                  >
                    View all {attention.length} in My Work
                    <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                ) : null}
              </div>
            ) : null}

            <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.9fr)_minmax(18rem,1fr)]">
              <div className="grid min-w-0 gap-6">
                {rows.length > 0 ? (
                  <WorkOverview rows={rows} />
                ) : (
                  <EmptyWork canPost={viewer.canPost} />
                )}
              </div>

              <aside
                aria-label="Money, messages, and activity"
                className="grid gap-4"
              >
                <MoneyCard stats={stats} />
                <MessagesCard
                  messages={messages}
                  onRetry={unread.retry}
                  unread={unread.count}
                  unreadState={unread.state}
                />
                <WorkActivity items={recentActivity} />
              </aside>
            </div>
          </>
        ) : null}
      </div>
    </AppShell>
  );
}

function EmptyWork({ canPost }: { canPost: boolean }) {
  return (
    <section className="rounded-2xl border border-dashed border-zinc-300 bg-white p-5 sm:p-6 dark:border-zinc-700 dark:bg-zinc-900">
      <h2 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
        No tasks yet
      </h2>
      <p className="mt-1 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
        Post a task to start receiving offers, or browse local work nearby.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button asChild size="sm">
          <Link href={canPost ? "/tasks/new" : "/profile"}>
            {canPost ? "Post a task" : "Complete profile"}
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline">
          <Link href="/tasks">Browse tasks</Link>
        </Button>
      </div>
    </section>
  );
}
