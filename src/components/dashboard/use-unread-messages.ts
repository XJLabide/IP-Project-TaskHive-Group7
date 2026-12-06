"use client";

import { useCallback, useEffect, useState } from "react";

export type UnreadMessages = {
  count: number | null;
  state: "loading" | "ready" | "error";
  retry: () => void;
};

/**
 * Unread message count for the dashboard stat. Demo mode has no server inbox,
 * so it resolves immediately instead of calling a route that will reject it.
 */
export function useUnreadMessages({ enabled }: { enabled: boolean }): UnreadMessages {
  const [count, setCount] = useState<number | null>(enabled ? null : 0);
  const [state, setState] = useState<"loading" | "ready" | "error">(
    enabled ? "loading" : "ready",
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();

    void fetch("/api/notifications", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Unread messages failed to load.");
        return (await response.json()) as { data?: { unreadMessageCount?: unknown } };
      })
      .then((payload) => {
        if (controller.signal.aborted) return;
        const next = Number(payload.data?.unreadMessageCount ?? 0);
        setCount(Number.isFinite(next) && next > 0 ? next : 0);
        setState("ready");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setState("error");
      });

    return () => controller.abort();
  }, [attempt, enabled]);

  const retry = useCallback(() => {
    setState("loading");
    setAttempt((value) => value + 1);
  }, []);

  return { count, state, retry };
}
