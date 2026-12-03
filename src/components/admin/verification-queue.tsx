"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { Button } from "@/components/ui/button";
import { requestData } from "@/lib/marketplace/http";
import { cn } from "@/lib/utils";

type Submission = {
  userId: string;
  name: string;
  email: string;
  emailVerified: boolean;
  phone: string | null;
  location: string | null;
  joinedAt: string;
  submittedAt: string | null;
};
type QueueResponse = { items: Submission[]; pagination: { page: number; total: number; totalPages: number } };

function dateLabel(value: string | null) {
  if (!value) return "Just now";
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(new Date(value));
}

function QueueSkeleton() {
  return (
    <div aria-busy="true" className="mt-5 grid gap-4 xl:grid-cols-[13rem_minmax(0,1fr)]" role="status">
      <span className="sr-only">Loading ID submissions…</span>
      <div aria-hidden="true" className="grid gap-2">
        {[0, 1, 2].map((row) => <div className="h-16 rounded-lg bg-zinc-100 motion-safe:animate-pulse dark:bg-zinc-800" key={row} />)}
      </div>
      <div aria-hidden="true" className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.7fr)]">
        <div className="h-72 rounded-lg bg-zinc-100 motion-safe:animate-pulse dark:bg-zinc-800" />
        <div className="grid content-start gap-3">
          {[0, 1, 2, 3].map((row) => <div className="h-10 rounded-lg bg-zinc-100 motion-safe:animate-pulse dark:bg-zinc-800" key={row} />)}
        </div>
      </div>
    </div>
  );
}

export function VerificationQueue() {
  const [items, setItems] = useState<Submission[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [imageState, setImageState] = useState<{ userId: string; status: "loaded" | "error" } | null>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [busyUser, setBusyUser] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [reloadCount, setReloadCount] = useState(0);
  const selected = items.find((item) => item.userId === selectedUserId) ?? items[0];
  const imageLoaded = imageState?.status === "loaded" && imageState.userId === selected?.userId;
  const imageFailed = imageState?.status === "error" && imageState.userId === selected?.userId;

  useEffect(() => {
    const controller = new AbortController();
    void requestData<QueueResponse>("/api/admin/verifications/pending?page=" + page, { signal: controller.signal })
      .then((data) => {
        setItems(data.items);
        setPage(data.pagination.page);
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
        setLoadError("");
      })
      .catch((cause: unknown) => {
        if (!controller.signal.aborted) setLoadError(cause instanceof Error ? cause.message : "Could not load ID submissions.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, reloadCount]);

  async function decide(userId: string, outcome: "approved" | "denied") {
    setBusyUser(userId);
    setError("");
    try {
      await requestData("/api/admin/verifications/" + encodeURIComponent(userId) + "/decision", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ outcome, reason: reasons[userId]?.trim() }),
      });
      setLoading(true);
      if (items.length === 1 && page > 1) setPage((current) => current - 1);
      else setReloadCount((current) => current + 1);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the verification decision.");
    } finally {
      setBusyUser(null);
    }
  }

  return (
    <section aria-labelledby="verification-queue-title" className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight" id="verification-queue-title">Tasker identity checks</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Review one government ID image before allowing a Tasker to be assigned.</p>
        </div>
        <span className="rounded-full border border-zinc-200 px-3 py-1 text-xs font-semibold tabular-nums text-zinc-600 dark:border-zinc-700 dark:text-zinc-300">{total} pending</span>
      </div>

      {error ? <p className="mt-4 text-sm text-red-700 dark:text-red-400" role="alert">{error}</p> : null}
      {loadError ? (
        <div className="mt-4 flex flex-wrap items-center gap-3" role="alert">
          <p className="text-sm text-red-700 dark:text-red-400">{loadError}</p>
          <Button onClick={() => { setLoadError(""); setLoading(true); setReloadCount((current) => current + 1); }} size="sm" type="button" variant="outline">Try again</Button>
        </div>
      ) : loading ? <QueueSkeleton /> : items.length === 0 ? (
        <p className="mt-4 rounded-lg bg-zinc-50 p-4 text-sm text-zinc-500 dark:bg-zinc-800/60 dark:text-zinc-400">No identity checks are waiting for review.</p>
      ) : (
        <div className="mt-5 grid min-w-0 gap-5 xl:grid-cols-[13rem_minmax(0,1fr)]">
          <aside aria-label="Pending applicants" className="min-w-0 border-b border-zinc-200 pb-4 dark:border-zinc-800 xl:border-b-0 xl:border-r xl:pb-0 xl:pr-4">
            <h3 className="text-sm font-semibold">Pending applicants</h3>
            <div className="mt-3 flex gap-2 overflow-x-auto pb-2 xl:flex-col xl:overflow-visible xl:pb-0">
              {items.map((item) => (
                <button
                  aria-pressed={selected.userId === item.userId}
                  className={cn(
                    "min-w-44 rounded-lg border px-3 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] disabled:cursor-wait xl:min-w-0 xl:w-full",
                    selected.userId === item.userId
                      ? "border-[#D19300] bg-[#FFD50D]/10 text-zinc-950 dark:border-[#FFD50D] dark:bg-[#FFD50D]/10 dark:text-zinc-50"
                      : "border-zinc-200 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/70",
                  )}
                  disabled={busyUser !== null}
                  key={item.userId}
                  onClick={() => setSelectedUserId(item.userId)}
                  type="button"
                >
                  <span className="block truncate text-sm font-semibold">{item.name}</span>
                  <span className="mt-1 block text-xs text-zinc-500 dark:text-zinc-400">{dateLabel(item.submittedAt)}</span>
                </button>
              ))}
            </div>
            {totalPages > 1 ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 pt-3 text-xs dark:border-zinc-800">
                <span className="tabular-nums text-zinc-500 dark:text-zinc-400">Page {page} of {totalPages}</span>
                <div className="flex gap-2">
                  <Button disabled={busyUser !== null || page <= 1} onClick={() => { setLoading(true); setPage((current) => current - 1); }} size="sm" type="button" variant="outline">Previous</Button>
                  <Button disabled={busyUser !== null || page >= totalPages} onClick={() => { setLoading(true); setPage((current) => current + 1); }} size="sm" type="button" variant="outline">Next</Button>
                </div>
              </div>
            ) : null}
          </aside>

          <article aria-label={selected.name + " identity review"} className="min-w-0">
            <h3 className="text-base font-semibold">{selected.name}</h3>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Submitted {dateLabel(selected.submittedAt)}</p>
            <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.7fr)]">
              <div className="min-w-0">
                <h4 className="text-sm font-semibold">Government ID</h4>
                <div className="relative mt-2 min-h-48 overflow-hidden rounded-lg bg-zinc-100 dark:bg-zinc-950">
                  {!imageLoaded && !imageFailed ? <div aria-busy="true" className="absolute inset-0 bg-zinc-100 motion-safe:animate-pulse dark:bg-zinc-800" role="status"><span className="sr-only">Loading ID image…</span></div> : null}
                  {imageFailed ? <p className="p-4 text-sm text-red-700 dark:text-red-400" role="alert">Could not load this ID image. Reload the page to retry.</p> : null}
                  <Image
                    alt={"Government ID submitted by " + selected.name}
                    className={cn("h-auto max-h-[36rem] w-full object-contain", imageLoaded ? "opacity-100" : "opacity-0")}
                    height={1200}
                    key={selected.userId}
                    loading="eager"
                    onError={() => setImageState({ userId: selected.userId, status: "error" })}
                    onLoad={() => setImageState({ userId: selected.userId, status: "loaded" })}
                    src={"/api/admin/verifications/" + encodeURIComponent(selected.userId) + "/document"}
                    unoptimized
                    width={1200}
                  />
                </div>
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold">Person details</h4>
                <dl className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200 text-sm dark:divide-zinc-800 dark:border-zinc-800">
                  <div className="py-2"><dt className="text-xs text-zinc-500 dark:text-zinc-400">Account name</dt><dd className="mt-0.5 break-words font-medium">{selected.name}</dd></div>
                  <div className="py-2"><dt className="text-xs text-zinc-500 dark:text-zinc-400">Email</dt><dd className="mt-0.5 break-all font-medium">{selected.email}</dd></div>
                  <div className="py-2"><dt className="text-xs text-zinc-500 dark:text-zinc-400">Email status</dt><dd className="mt-0.5 font-medium">{selected.emailVerified ? "Verified" : "Not verified"}</dd></div>
                  <div className="py-2"><dt className="text-xs text-zinc-500 dark:text-zinc-400">Phone</dt><dd className="mt-0.5 break-words font-medium">{selected.phone || "Not provided"}</dd></div>
                  <div className="py-2"><dt className="text-xs text-zinc-500 dark:text-zinc-400">Location</dt><dd className="mt-0.5 break-words font-medium">{selected.location || "Not provided"}</dd></div>
                  <div className="py-2"><dt className="text-xs text-zinc-500 dark:text-zinc-400">Joined</dt><dd className="mt-0.5 font-medium">{dateLabel(selected.joinedAt)}</dd></div>
                </dl>
                <label className="mt-5 grid gap-2 text-sm font-medium">Reason if rejecting
                  <textarea className="min-h-24 rounded-lg border border-zinc-300 bg-white p-3 text-sm font-normal outline-none focus-visible:ring-2 focus-visible:ring-[#FFC800] dark:border-zinc-700 dark:bg-zinc-950" onChange={(event) => setReasons((current) => ({ ...current, [selected.userId]: event.target.value }))} placeholder="Explain what the applicant needs to correct." value={reasons[selected.userId] ?? ""} />
                </label>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Button disabled={busyUser !== null} onClick={() => void decide(selected.userId, "approved")} size="sm" type="button">{busyUser === selected.userId ? "Saving…" : "Approve ID"}</Button>
                  <Button disabled={busyUser !== null || (reasons[selected.userId]?.trim().length ?? 0) < 3} onClick={() => void decide(selected.userId, "denied")} size="sm" type="button" variant="outline">Reject with reason</Button>
                </div>
                <p className="mt-3 text-xs leading-5 text-zinc-500 dark:text-zinc-400">The image is served through an Admin-only route and removed after the decision.</p>
              </div>
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
