"use client";

import { AppShell } from "@/components/layout/app-shell";
import { PublicPageLoading } from "@/components/layout/public-page-loading";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { useViewer } from "@/components/viewer/viewer-provider";

export default function DashboardLoading() {
  const { viewer } = useViewer();
  if (!viewer.signedIn) return <PublicPageLoading />;

  return (
    <AppShell
      description="Your tasks, applications, messages, and earnings in one place."
      showHeader={false}
      showMobilePrimaryAction={false}
      title="Dashboard"
    >
      <div className="grid gap-6 sm:gap-8">
        <div aria-hidden="true" className="grid gap-3 border-b border-zinc-200 pb-6 dark:border-zinc-800">
          <div className="h-3 w-24 animate-pulse rounded bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-800" />
          <div className="h-9 w-72 max-w-full animate-pulse rounded-xl bg-zinc-200 motion-reduce:animate-none dark:bg-zinc-800" />
          <div className="h-4 w-64 max-w-full animate-pulse rounded bg-zinc-100 motion-reduce:animate-none dark:bg-zinc-900" />
        </div>
        <DashboardSkeleton />
      </div>
    </AppShell>
  );
}
