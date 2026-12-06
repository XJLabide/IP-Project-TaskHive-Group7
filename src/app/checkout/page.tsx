"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ExternalLink, WalletCards } from "lucide-react";
import { WorkList, WorkSection } from "@/components/dashboard/work-section";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function CheckoutPage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-zinc-500">Loading checkout…</p>}>
      <CheckoutContent />
    </Suspense>
  );
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const taskId = searchParams.get("taskId")?.trim() ?? "";
  if (!taskId) return <PendingTasks />;
  return <TaskCheckout key={taskId} taskId={taskId} paymentReturn={searchParams.get("payment")} />;
}

function TaskCheckout({ taskId, paymentReturn }: { taskId: string; paymentReturn: string | null }) {
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);

  async function startCheckout() {
    if (!taskId || pending) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError("");
    setCheckoutUrl(null);

    try {
      const response = await fetch("/api/payments/checkout", {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ taskId }),
      });
      const body: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message = body && typeof body === "object" && "error" in body && typeof body.error === "string"
          ? body.error : "Checkout is currently unavailable. Please try again later.";
        setError(message);
        return;
      }

      const data = body && typeof body === "object" && "data" in body ? body.data : null;
      if (!data || typeof data !== "object" || !("checkoutUrl" in data) || typeof data.checkoutUrl !== "string" || !("provider" in data)) {
        throw new Error("Invalid checkout response");
      }
      const url = new URL(data.checkoutUrl);
      const expectedHost = data.provider === "stripe" ? "checkout.stripe.com"
        : data.provider === "paymongo" ? "checkout.paymongo.com"
        : data.provider === "maya" ? ["payments-web-sandbox.paymaya.com", "payments-web-sandbox.maya.ph"] : null;
      if (url.protocol !== "https:" || !expectedHost || !(Array.isArray(expectedHost) ? expectedHost.includes(url.hostname) : url.hostname === expectedHost) || url.username || url.password || url.port) {
        throw new Error("Invalid checkout URL");
      }
      setCheckoutUrl(url.toString());
    } catch {
      if (!controller.signal.aborted) setError("Checkout is currently unavailable. Please try again later.");
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return (
    <AppShell title="Checkout" description="Continue to your payment provider to pay for this task.">
      <div className="mx-auto grid max-w-2xl gap-6">
        <Link className="flex w-fit items-center gap-2 text-sm text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100" href="/checkout">
          <ArrowLeft className="h-4 w-4" /> Back to payments
        </Link>
        <Card>
          <CardContent className="grid gap-4 p-6">
            <div>
              <h2 className="text-lg font-semibold">Pay with your payment provider</h2>
              <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                Payment details are entered on the provider’s checkout page. Your assignment activates after payment is confirmed.
              </p>
            </div>
            {paymentReturn === "cancelled" ? <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">The payment was cancelled or didn’t go through. No payment was confirmed; you can retry below.</p> : null}
            {paymentReturn === "success" ? <PaymentStatus taskId={taskId} /> : null}
            {error ? <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p> : null}
            {paymentReturn === "success" ? (
              <Button asChild className="w-fit" variant="outline"><Link href="/checkout">View pending payments</Link></Button>
            ) : checkoutUrl ? (
              <Button asChild className="w-fit">
                <a href={checkoutUrl}>Open payment provider <ExternalLink className="h-4 w-4" /></a>
              </Button>
            ) : (
              <Button className="w-fit" disabled={!taskId || pending} onClick={() => void startCheckout()} type="button">
                {pending
                  ? paymentReturn === "cancelled" ? "Checking payment status…" : "Preparing checkout…"
                  : paymentReturn === "cancelled" ? "Retry payment" : "Continue to payment"}
              </Button>
            )}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}


type PendingTask = { id: string; title: string; amountCents: number | null; currency: string };
type PaymentHistoryItem = {
  id: string;
  taskId: string;
  taskTitle: string;
  taskStatus: string;
  role: "poster" | "tasker";
  provider: string;
  currency: string;
  amountCents: number;
  platformFeeCents: number;
  refundedCents: number;
  status: "pending" | "not_completed" | "held" | "released" | "refunded" | "under_review";
  transactionAt: string;
  payoutReleasedAt: string | null;
};
type HistoryRoleFilter = "all" | "poster" | "tasker";
type HistoryPeriod = "all" | "30" | "90" | "year";

const selectClass = "h-10 rounded-lg border border-zinc-200 bg-white px-3 text-sm text-zinc-800 outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100";

function PendingTasks() {
  const [tasks, setTasks] = useState<PendingTask[] | null>(null);
  const [history, setHistory] = useState<PaymentHistoryItem[]>([]);
  const [historyNextCursor, setHistoryNextCursor] = useState<string | null>(null);
  const [loadingMoreHistory, setLoadingMoreHistory] = useState(false);
  const [error, setError] = useState("");
  const [roleFilter, setRoleFilter] = useState<HistoryRoleFilter>("all");
  const [period, setPeriod] = useState<HistoryPeriod>("all");
  const [newestFirst, setNewestFirst] = useState(true);
  const [showAll, setShowAll] = useState(false);
  const [now, setNow] = useState(0);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function loadTasks() {
      try {
        const response = await fetch("/api/payments/checkout", { signal: controller.signal });
        if (!response.ok) {
          setError(response.status === 401 ? "Sign in to see your payments." : "Could not load payments. Please try again.");
          return;
        }
        const body: unknown = await response.json();
        const data = body && typeof body === "object" && "data" in body ? body.data : null;
        if (!data || typeof data !== "object" || !("tasks" in data) || !Array.isArray(data.tasks) || !("history" in data) || !Array.isArray(data.history)) throw new Error("Invalid response");
        setTasks(data.tasks.filter((task): task is PendingTask =>
          task !== null && typeof task === "object" && typeof task.id === "string" && typeof task.title === "string" && (typeof task.amountCents === "number" || task.amountCents === null) && typeof task.currency === "string"));
        setHistory(data.history.filter((item): item is PaymentHistoryItem =>
          item !== null && typeof item === "object" && typeof item.id === "string" && typeof item.taskTitle === "string"));
        setHistoryNextCursor("historyNextCursor" in data && typeof data.historyNextCursor === "string" ? data.historyNextCursor : null);
      } catch {
        if (!controller.signal.aborted) setError("Could not load payments. Please try again.");
      }
    }
    void loadTasks();
    return () => controller.abort();
  }, [reloadCount]);

  const filteredHistory = history
    .filter((item) => roleFilter === "all" || item.role === roleFilter)
    .filter((item) => {
      if (period === "all") return true;
      const date = new Date(item.transactionAt).getTime();
      const days = period === "year" ? 365 : Number(period);
      return date >= now - days * 24 * 60 * 60 * 1000;
    })
    .sort((a, b) => newestFirst
      ? new Date(b.transactionAt).getTime() - new Date(a.transactionAt).getTime()
      : new Date(a.transactionAt).getTime() - new Date(b.transactionAt).getTime());
  const visibleHistory = showAll ? filteredHistory : filteredHistory.slice(0, 5);

  async function loadMoreHistory() {
    if (!historyNextCursor || loadingMoreHistory) return;
    setLoadingMoreHistory(true);
    try {
      const response = await fetch(`/api/payments/checkout?historyCursor=${encodeURIComponent(historyNextCursor)}`);
      if (!response.ok) throw new Error("Could not load older payments.");
      const body: unknown = await response.json();
      const data = body && typeof body === "object" && "data" in body ? body.data : null;
      if (!data || typeof data !== "object" || !("history" in data) || !Array.isArray(data.history)) throw new Error("Invalid response");
      const next = data.history.filter((item): item is PaymentHistoryItem => item !== null && typeof item === "object" && typeof item.id === "string" && typeof item.taskTitle === "string");
      setHistory((current) => [...current, ...next]);
      setHistoryNextCursor("historyNextCursor" in data && typeof data.historyNextCursor === "string" ? data.historyNextCursor : null);
      setShowAll(true);
    } catch {
      setError("Could not load older payment history. Please try again.");
    } finally {
      setLoadingMoreHistory(false);
    }
  }

  function toggleHistory() {
    if (showAll) {
      setShowAll(false);
      return;
    }
    setShowAll(true);
    if (historyNextCursor) void loadMoreHistory();
  }

  const description = "Track incoming and past payments for your tasks.";

  return (
    <AppShell title="Payments" description={description}>
      <header className="mb-6 border-b border-zinc-200 pb-4 dark:border-zinc-800 lg:hidden">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#D19300] dark:text-[#FFD50D]">TaskHive workspace</p>
        <h1 className="mt-1 text-xl font-bold tracking-tight">Payments</h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">{description}</p>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(20rem,0.9fr)_minmax(0,1.7fr)]">
        <WorkSection id="pending-payments" title="Pending payments" count={tasks?.length ?? 0}>
          {error ? (
            <div className="mb-3 grid justify-items-start gap-2">
              <p role="alert" className="text-sm text-red-700 dark:text-red-400">{error}</p>
              <Button onClick={() => { setError(""); setTasks(null); setReloadCount((count) => count + 1); }} size="sm" type="button" variant="outline">Try again</Button>
            </div>
          ) : null}
          {!tasks && !error ? <p role="status" className="text-sm text-zinc-500">Loading pending payments…</p> : null}
          {tasks?.length === 0 ? (
            <Card>
              <CardContent className="grid min-h-56 content-center justify-items-center gap-3 p-5 text-center">
                <span className="grid h-16 w-16 place-items-center rounded-xl bg-[#FFF4CF] text-zinc-900 dark:bg-[#403716] dark:text-[#FFE99E]">
                  <WalletCards aria-hidden="true" className="h-8 w-8" strokeWidth={1.7} />
                </span>
                <h3 className="text-base font-semibold">You’re all caught up</h3>
                <p className="max-w-xs text-sm leading-6 text-zinc-600 dark:text-zinc-400">Payments that need your action will appear here. Completed payments and payouts stay in your history.</p>
                <Button asChild size="sm" variant="outline"><Link href="/my-work">View your work</Link></Button>
              </CardContent>
            </Card>
          ) : null}
          {tasks?.length ? (
            <WorkList>
              {tasks.map((task) => (
                <li className="flex items-center justify-between gap-4 p-5" key={task.id}>
                  <div className="min-w-0">
                    <h3 className="break-words text-base font-semibold">{task.title}</h3>
                    <p className="mt-1 text-sm tabular-nums text-zinc-500 dark:text-zinc-400">{task.amountCents === null ? "Accepted bid unavailable" : formatPaymentAmount(task.amountCents, task.currency)}</p>
                  </div>
                  <Button asChild size="sm"><Link href={`/checkout?taskId=${encodeURIComponent(task.id)}`}>Continue</Link></Button>
                </li>
              ))}
            </WorkList>
          ) : null}
        </WorkSection>

        <WorkSection
          id="payment-history"
          title="Payment history"
          count={filteredHistory.length}
          action={filteredHistory.length > 5 || historyNextCursor ? (
            <Button disabled={loadingMoreHistory} onClick={toggleHistory} size="sm" type="button" variant="outline">
              {loadingMoreHistory ? "Loading…" : historyNextCursor ? (showAll ? "Load older" : "View all") : showAll ? "Show less" : "View all"}
            </Button>
          ) : undefined}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              <label className="sr-only" htmlFor="payment-role-filter">Payment type</label>
              <select className={selectClass} id="payment-role-filter" onChange={(event) => setRoleFilter(event.target.value as HistoryRoleFilter)} value={roleFilter}>
                <option value="all">All payments</option><option value="poster">Payments made</option><option value="tasker">Payouts earned</option>
              </select>
              <label className="sr-only" htmlFor="payment-period-filter">Date range</label>
              <select className={selectClass} id="payment-period-filter" onChange={(event) => { setPeriod(event.target.value as HistoryPeriod); setNow(Date.now()); }} value={period}>
                <option value="all">All time</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="year">Last 12 months</option>
              </select>
            </div>
            <label className="sr-only" htmlFor="payment-sort">Sort payment history</label>
            <select className={selectClass} id="payment-sort" onChange={(event) => setNewestFirst(event.target.value === "newest")} value={newestFirst ? "newest" : "oldest"}>
              <option value="newest">Newest first</option><option value="oldest">Oldest first</option>
            </select>
          </div>
          {error ? <p role="alert" className="mt-3 text-sm text-red-700 dark:text-red-400">Payment history is unavailable. Please try again.</p> : null}
          {!tasks && !error ? <p role="status" className="mt-3 text-sm text-zinc-500">Loading payment history…</p> : null}
          {tasks && filteredHistory.length === 0 ? (
            <Card className="mt-3">
              <CardContent className="p-5 text-sm text-zinc-600 dark:text-zinc-400">
                {history.length ? "No payments match these filters." : historyNextCursor ? "No matches on this page. Check older payment history." : "Your payment and payout history will appear here."}
              </CardContent>
            </Card>
          ) : null}
          {visibleHistory.length > 0 ? (
            <div className="mt-3">
              <WorkList>
                {visibleHistory.map((item) => (
                  <li className="grid gap-3 p-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center" key={item.id}>
                    <div className="grid gap-1">
                      <h3 className="text-base font-semibold">{item.taskTitle}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">{item.role === "poster" ? "Poster" : "Tasker"} · {item.provider === "maya" ? "Maya" : item.provider}</p>
                      <time className="text-xs text-zinc-500 dark:text-zinc-400" dateTime={item.transactionAt}>
                        {new Date(item.transactionAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                      </time>
                      {item.role === "poster" && item.status === "held" ? <p className="text-xs text-zinc-500 dark:text-zinc-400">{taskStatusLabel(item.taskStatus)}</p> : null}
                      {item.role === "tasker" && item.status === "held" ? <p className="text-xs text-zinc-500 dark:text-zinc-400">The payment is held until task completion.</p> : null}
                      {item.role === "tasker" && item.status === "released" ? <p className="text-xs text-zinc-500 dark:text-zinc-400">TaskHive recorded the payout release.</p> : null}
                      {item.role === "poster" && item.refundedCents > 0 ? <p className="text-xs text-zinc-500 dark:text-zinc-400">Refunded {formatPaymentAmount(item.refundedCents, item.currency)}</p> : null}
                    </div>
                    <div className="grid justify-items-start gap-2 sm:justify-items-end">
                      <p className="text-sm font-semibold tabular-nums">{paymentAmountLabel(item)} {formatPaymentAmount(item.amountCents, item.currency)}</p>
                      <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${historyStatusClass(item.status, item.role)}`}>{historyStatusLabel(item.status, item.role)}</span>
                    </div>
                  </li>
                ))}
              </WorkList>
            </div>
          ) : null}
        </WorkSection>
      </div>
    </AppShell>
  );
}

function historyStatusClass(status: PaymentHistoryItem["status"], role: PaymentHistoryItem["role"]) {
  if (status === "released" && role === "tasker") return "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-400/35 dark:bg-blue-400/15 dark:text-blue-300";
  if (role === "poster" && (status === "held" || status === "released")) return "border-[#75D333]/40 bg-[#75D333]/15 text-[#2f6b12] dark:text-[#75D333]";
  if (status === "held") return "border-violet-300 bg-violet-50 text-violet-800 dark:border-violet-400/35 dark:bg-violet-400/15 dark:text-violet-300";
  if (status === "refunded") return "border-zinc-300 bg-zinc-100 text-zinc-700 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";
  if (status === "not_completed") return "border-red-300 bg-red-50 text-red-800 dark:border-red-400/35 dark:bg-red-400/15 dark:text-red-300";
  if (status === "under_review") return "border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-400/35 dark:bg-orange-400/15 dark:text-orange-300";
  return "border-[#FFC800]/40 bg-[#FFD50D]/20 text-yellow-900 dark:bg-[#FFC800]/15 dark:text-[#FFE47A]";
}

function formatPaymentAmount(cents: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(cents / 100);
}

function paymentAmountLabel(item: PaymentHistoryItem) {
  if (item.status === "not_completed") return item.role === "poster" ? "Attempted" : "Expected";
  if (item.status === "pending") return item.role === "poster" ? "Pending" : "Expected";
  if (item.status === "held") return item.role === "poster" ? "Paid" : "Payout";
  if (item.status === "released") return item.role === "poster" ? "Paid" : "Payout released";
  if (item.status === "refunded") return "Refunded";
  return item.role === "poster" ? "Under review" : "Payout under review";
}

function historyStatusLabel(status: PaymentHistoryItem["status"], role: PaymentHistoryItem["role"]) {
  if (status === "held") return role === "tasker" ? "Payout held" : "Paid";
  if (status === "released") return role === "tasker" ? "Payout released" : "Paid";
  if (status === "not_completed") return "Not completed";
  if (status === "under_review") return "Under review";
  if (status === "refunded") return "Refunded";
  return "Pending";
}

function taskStatusLabel(status: string) {
  if (status === "ASSIGNED" || status === "IN_PROGRESS") return "Task in progress";
  if (status === "AWAITING_CONFIRMATION") return "Awaiting confirmation";
  if (status === "COMPLETED") return "Task complete";
  if (status === "DISPUTED") return "Disputed";
  if (status === "CANCELLATION_REVIEW") return "Cancellation under review";
  return "Assignment pending";
}


type PaymentState = "pending" | "confirmed" | "refunded" | "needs_attention" | "unpaid" | "error";

function PaymentStatus({ taskId }: { taskId: string }) {
  const [status, setStatus] = useState<PaymentState>("pending");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let attempts = 0;
    let timeout: number | undefined;
    async function checkStatus() {
      try {
        const response = await fetch(`/api/payments/checkout?taskId=${encodeURIComponent(taskId)}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Status unavailable");
        const body: unknown = await response.json();
        const data = body && typeof body === "object" && "data" in body ? body.data : null;
        const value = data && typeof data === "object" && "status" in data ? data.status : null;
        if (value !== "pending" && value !== "confirmed" && value !== "refunded" && value !== "needs_attention" && value !== "unpaid") throw new Error("Invalid status");
        if (!controller.signal.aborted) setStatus(value);
        if (value === "pending" && ++attempts < 12) timeout = window.setTimeout(() => void checkStatus(), 5_000);
      } catch {
        if (!controller.signal.aborted) setStatus("error");
        if (!controller.signal.aborted && ++attempts < 12) timeout = window.setTimeout(() => void checkStatus(), 5_000);
      }
    }
    void checkStatus();
    return () => {
      controller.abort();
      if (timeout !== undefined) window.clearTimeout(timeout);
    };
  }, [taskId, refresh]);

  const message = status === "confirmed" ? "Payment confirmed."
    : status === "refunded" ? "This payment was refunded."
    : status === "unpaid" ? "Payment was not completed. You can try again from pending payments."
    : status === "needs_attention" ? "This payment or assignment needs review. Contact support."
    : status === "error" ? "Could not check payment status. Please try again."
    : "Waiting for Maya to confirm payment. Checking automatically…";

  return (
    <div className="grid gap-3">
      <p role="status" className="text-sm text-zinc-600 dark:text-zinc-400">{message}</p>
      {status === "pending" || status === "error" ? <Button className="w-fit" onClick={() => setRefresh((value) => value + 1)} size="sm" type="button" variant="outline">Check payment status</Button> : null}
    </div>
  );
}
