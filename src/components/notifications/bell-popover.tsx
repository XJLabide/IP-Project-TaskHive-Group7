"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bell, CheckCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  formatFullTimestamp,
  formatNotificationBody,
  formatRelativeTimestamp,
} from "@/lib/notifications/format";

type PreviewNotification = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  href: string;
  readAt: string | null;
  createdAt: string;
};

export function NotificationBellPopover({ unreadCount }: { unreadCount: number }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  const [items, setItems] = useState<PreviewNotification[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  function loadPreview() {
    setLoading(true);
    setError(false);
    void fetch("/api/notifications", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Failed");
        const payload = await response.json();
        const list = Array.isArray(payload?.data?.notifications)
          ? (payload.data.notifications as PreviewNotification[])
          : [];
        setItems(list.slice(0, 5));
      })
      .catch(() => {
        setError(true);
      })
      .finally(() => {
        setLoading(false);
      });
  }

  function handleToggle() {
    const next = !open;
    setOpen(next);
    if (next) loadPreview();
  }

  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const response = await fetch("/api/notifications", { method: "PATCH" });
      if (!response.ok) return;
      const nowIso = new Date().toISOString();
      setItems((current) => current.map((item) => (item.readAt ? item : { ...item, readAt: nowIso })));
      window.dispatchEvent(new Event("taskhive-notifications-change"));
    } finally {
      setMarkingAll(false);
    }
  }

  const label =
    unreadCount > 0 ? `Open notifications (${unreadCount} unread)` : "Open notifications";

  return (
    <div className="relative" ref={containerRef}>
      <Button
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={label}
        className="relative h-9 w-9 px-0"
        onClick={handleToggle}
        size="sm"
        title={label}
        type="button"
        variant="outline"
      >
        <Bell aria-hidden="true" className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-1.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-[#FFC800] px-1 text-[10px] font-bold leading-none text-zinc-950 tabular-nums ring-2 ring-white dark:ring-zinc-950">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Button>

      {open ? (
        <div
          aria-label="Recent notifications"
          className="absolute right-0 z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xl dark:border-zinc-800 dark:bg-zinc-950"
          role="dialog"
        >
          <div className="flex items-center justify-between gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">Notifications</h2>
              {unreadCount > 0 ? (
                <span className="rounded-full bg-[#FFC800]/25 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#8A5A00] dark:bg-[#FFD50D]/20 dark:text-[#FFD50D]">
                  {unreadCount} unread
                </span>
              ) : null}
            </div>
            {unreadCount > 0 ? (
              <button
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
                disabled={markingAll}
                onClick={() => void handleMarkAllRead()}
                type="button"
              >
                <CheckCheck aria-hidden="true" className="h-3.5 w-3.5" />
                {markingAll ? "Marking…" : "Mark all read"}
              </button>
            ) : null}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="grid gap-3 p-4" role="status">
                <span className="sr-only">Loading notifications…</span>
                {[0, 1, 2].map((i) => (
                  <div className="grid gap-1.5" key={i}>
                    <div className="h-3.5 w-3/5 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
                    <div className="h-3 w-4/5 animate-pulse rounded bg-zinc-100 dark:bg-zinc-900" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="grid justify-items-center gap-2 p-6 text-center">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">Could not load recent notifications.</p>
                <Button onClick={loadPreview} size="sm" type="button" variant="outline">
                  Try again
                </Button>
              </div>
            ) : items.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">No notifications yet</p>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  Updates about your tasks, messages, and offers will show up here.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {items.map((item) => {
                  const unread = !item.readAt;
                  const body = formatNotificationBody(item.body);
                  return (
                    <li className={unread ? "bg-[#FFC800]/[0.06]" : undefined} key={item.id}>
                      <Link
                        className="block px-4 py-3 transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900/70"
                        href={item.href}
                        onClick={() => setOpen(false)}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className={`text-xs leading-5 ${unread ? "font-semibold text-zinc-950 dark:text-zinc-50" : "font-medium text-zinc-700 dark:text-zinc-300"}`}>
                            {item.title}
                          </p>
                          {unread ? (
                            <span aria-label="Unread" className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#D19300] dark:bg-[#FFD50D]" />
                          ) : null}
                        </div>
                        {body ? (
                          <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                            {body}
                          </p>
                        ) : null}
                        <time
                          className="mt-1 block text-[11px] text-zinc-400 dark:text-zinc-500"
                          dateTime={item.createdAt}
                          title={formatFullTimestamp(item.createdAt)}
                        >
                          {formatRelativeTimestamp(item.createdAt)}
                        </time>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <Link
            className="flex items-center justify-center gap-1.5 border-t border-zinc-200 bg-zinc-50/70 px-4 py-2.5 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 hover:text-zinc-950 dark:border-zinc-800 dark:bg-zinc-900/50 dark:text-zinc-300 dark:hover:bg-zinc-900 dark:hover:text-zinc-50"
            href="/notifications"
            onClick={() => setOpen(false)}
          >
            View all notifications
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}
    </div>
  );
}

