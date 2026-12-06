"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useViewer } from "@/components/viewer/viewer-provider";
import { applicationsForTasker } from "@/lib/applications/demo";
import {
  canWithdraw,
  type ApplicationKind,
  type ApplicationStatus,
} from "@/lib/applications/rules";
import type { ApplicationView } from "@/lib/applications/service";
import { MarketplaceApiError, requestData } from "@/lib/marketplace/http";
import { useMarketplace } from "@/lib/mock-marketplace-store";
import { useMockTasks } from "@/lib/mock-task-store";
import type { UiTaskStatus } from "@/lib/tasks/types";

/** One application as the tracker renders it, in demo and persistent mode alike. */
export type MyApplicationRow = {
  id: string;
  kind: ApplicationKind;
  taskId: string;
  taskTitle: string;
  taskStatus: UiTaskStatus | null;
  status: ApplicationStatus;
  amountCents: number | null;
  message: string | null;
  estimatedTime: string | null;
  createdAt: string | null;
  withdrawable: boolean;
  blockedReason: string | null;
};

export type MyApplicationsStatus = "loading" | "ready" | "error" | "signed_out";

export type WithdrawOutcome = { ok: boolean; message: string };

export type MyApplicationsController = {
  status: MyApplicationsStatus;
  rows: MyApplicationRow[];
  loadError: string | null;
  retry: () => void;
  withdraw: (application: MyApplicationRow) => Promise<WithdrawOutcome>;
};

/** The demo tracker reads the browser-session marketplace store. */
export function useDemoApplications(): MyApplicationsController {
  const { viewer } = useViewer();
  const { applications, withdraw: withdrawFromStore } = useMarketplace();
  const { tasks } = useMockTasks();
  const tasker = viewer.displayName;

  const rows = useMemo<MyApplicationRow[]>(() => {
    if (!tasker) return [];

    return applicationsForTasker(applications, tasker).map((application) => {
      const task = tasks.find((candidate) => candidate.id === application.taskId);
      const decision = task
        ? canWithdraw({
            applicationStatus: application.status,
            taskStatus: task.status,
          })
        : null;

      return {
        id: application.id,
        kind: application.kind,
        taskId: application.taskId,
        taskTitle: task?.title ?? "Task no longer in this session",
        taskStatus: task?.status ?? null,
        status: application.status,
        amountCents: application.amountCents,
        message: application.message,
        estimatedTime: application.estimatedTime,
        createdAt: application.createdAt,
        withdrawable: decision?.allowed ?? false,
        blockedReason: decision && !decision.allowed ? decision.reason : null,
      };
    });
  }, [applications, tasker, tasks]);

  const withdraw = useCallback(
    async (application: MyApplicationRow): Promise<WithdrawOutcome> => {
      const task = tasks.find((candidate) => candidate.id === application.taskId);
      if (!task || !tasker) {
        return {
          ok: false,
          message: "This task is no longer available in this session.",
        };
      }

      const result = withdrawFromStore(task, tasker, application.id);
      return result.ok
        ? { ok: true, message: "Application withdrawn." }
        : { ok: false, message: result.reason };
    },
    [tasker, tasks, withdrawFromStore],
  );

  const retry = useCallback(() => {
    // The demo store is synchronous, so reloading has nothing to re-request.
  }, []);

  return { status: "ready", rows, loadError: null, retry, withdraw };
}

type PersistentLoadState =
  | { status: "loading"; rows: MyApplicationRow[] }
  | { status: "ready"; rows: MyApplicationRow[] }
  | { status: "signed_out"; rows: MyApplicationRow[] }
  | { status: "error"; rows: MyApplicationRow[]; message: string };

function toRow(application: ApplicationView): MyApplicationRow {
  const decision = canWithdraw({
    applicationStatus: application.status,
    taskStatus: application.taskStatus,
  });

  return {
    id: application.id,
    kind: application.kind,
    taskId: application.taskId,
    taskTitle: application.taskTitle,
    taskStatus: application.taskStatus,
    status: application.status,
    amountCents: application.amountCents,
    message: application.message,
    estimatedTime: application.estimatedTime,
    createdAt: application.createdAt ? String(application.createdAt) : null,
    withdrawable: decision.allowed,
    blockedReason: decision.allowed ? null : decision.reason,
  };
}

/** The signed-in tracker reads the applications API. */
export function usePersistentApplications(): MyApplicationsController {
  const [state, setState] = useState<PersistentLoadState>({
    status: "loading",
    rows: [],
  });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    void requestData<ApplicationView[]>("/api/applications", {
      signal: controller.signal,
    })
      .then((applications) => {
        setState({ status: "ready", rows: applications.map(toRow) });
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;

        if (reason instanceof MarketplaceApiError && reason.status === 401) {
          setState({ status: "signed_out", rows: [] });
          return;
        }

        setState({
          status: "error",
          rows: [],
          message:
            reason instanceof Error
              ? reason.message
              : "Could not load your applications.",
        });
      });

    return () => controller.abort();
  }, [reloadCount]);

  const retry = useCallback(() => {
    setState({ status: "loading", rows: [] });
    setReloadCount((count) => count + 1);
  }, []);

  const withdraw = useCallback(
    async (application: MyApplicationRow): Promise<WithdrawOutcome> => {
      try {
        await requestData(
          `/api/applications/${encodeURIComponent(application.id)}`,
          { method: "DELETE" },
        );
        setState((current) => ({
          ...current,
          rows: current.rows.map((row) =>
            row.id === application.id
              ? {
                  ...row,
                  status: "withdrawn",
                  withdrawable: false,
                  blockedReason: null,
                }
              : row,
          ),
        }));
        return { ok: true, message: "Application withdrawn." };
      } catch (reason) {
        return {
          ok: false,
          message:
            reason instanceof Error
              ? reason.message
              : "Could not withdraw this application.",
        };
      }
    },
    [],
  );

  return {
    status: state.status,
    rows: state.rows,
    loadError: state.status === "error" ? state.message : null,
    retry,
    withdraw,
  };
}
