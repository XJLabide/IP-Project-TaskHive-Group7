import Link from "next/link";
import { ChevronDown, LockKeyhole, Star } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { PublishedReviewsList } from "@/components/reviews/published-reviews-list";
import { ReviewForm } from "@/components/reviews/review-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { loadCurrentActor } from "@/lib/auth/current-actor";
import { guardPage } from "@/lib/auth/guard";
import { formatChatTime } from "@/lib/chat/demo";
import { getReviewOverview } from "@/lib/completion/service";

export const runtime = "nodejs";

function formatDate(value: Date | null): string {
  return value ? formatChatTime(value.toISOString()) : "when the window closes";
}

export default async function ReviewsPage() {
  await guardPage("view_private_account");
  const actor = await loadCurrentActor();

  if (!actor) {
    return (
      <AppShell
        description="Reviews unlock after task completion is confirmed."
        title="Two-Way Reviews"
      >
        <Card>
          <CardContent className="grid gap-3 p-5 sm:p-6">
            <p className="font-bold">Sign in to see your reviews</p>
            <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              Reviews are private until both participants submit or the 14-day window
              passes.
            </p>
            <Button asChild className="w-fit" size="sm">
              <Link href="/login">Sign in</Link>
            </Button>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  const overview = await getReviewOverview(actor.id);
  const isEmpty =
    overview.opportunities.length === 0 &&
    overview.waiting.length === 0 &&
    overview.received.length === 0;
  const ratingCounts = [5, 4, 3, 2, 1].map((stars) => {
    const count = overview.received.filter((review) => review.rating === stars).length;
    const percent =
      overview.received.length > 0 ? Math.round((count / overview.received.length) * 100) : 0;
    return { stars, count, percent };
  });
  const publishedReviews = overview.received.map((review) => ({
    ...review,
    publishedAt: review.publishedAt ? review.publishedAt.toISOString() : null,
  }));

  return (
    <AppShell
      description="Ratings and feedback from your completed tasks."
      title="Two-Way Reviews"
    >
      <div className="mb-5 flex flex-wrap items-center gap-2 text-xs font-medium text-zinc-600 dark:text-zinc-400">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 dark:border-zinc-800 dark:bg-zinc-900">
          <strong className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
            {overview.opportunities.length}
          </strong>{" "}
          to review
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 dark:border-zinc-800 dark:bg-zinc-900">
          <strong className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
            {overview.waiting.length}
          </strong>{" "}
          hidden
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 dark:border-zinc-800 dark:bg-zinc-900">
          <strong className="font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
            {overview.received.length}
          </strong>{" "}
          published
        </span>
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-6">
          {overview.opportunities.length > 0 ? (
            <section aria-labelledby="review-ready-title" className="grid gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#D19300] dark:text-[#FFD50D]">
                  Review ready
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight" id="review-ready-title">
                  Completed tasks waiting for your review
                </h2>
                <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                  Each side reviews once. Both reviews publish together, or after the
                  14-day window.
                </p>
              </div>

              {overview.opportunities.map((opportunity) => (
                <Card key={opportunity.taskId}>
                  <CardContent className="grid gap-4 p-5 sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-lg font-bold tracking-tight">
                          {opportunity.taskTitle}
                        </h3>
                        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                          Publishes with both reviews or on{" "}
                          {formatDate(opportunity.publishAt)}.
                        </p>
                      </div>
                      <Badge className="border-[#FFC800]/40 bg-[#FFD50D]/20 dark:bg-[#FFC800]/15">
                        Unlocked
                      </Badge>
                    </div>

                    <ReviewForm
                      counterpart={opportunity.counterpart}
                      role={opportunity.role}
                      taskId={opportunity.taskId}
                    />
                  </CardContent>
                </Card>
              ))}
            </section>
          ) : null}

          {overview.waiting.length > 0 ? (
            <section aria-labelledby="review-waiting-title" className="grid gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#D19300] dark:text-[#FFD50D]">
                  Hidden
                </p>
                <h2 className="mt-1 text-xl font-bold tracking-tight" id="review-waiting-title">
                  Your submitted reviews
                </h2>
              </div>

              {overview.waiting.map((item) => (
                <Card key={item.taskId}>
                  <CardContent className="flex flex-wrap items-start justify-between gap-3 p-5">
                    <div className="min-w-0">
                      <p className="font-bold">{item.taskTitle}</p>
                      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                        Waiting for {item.counterpart}. Publishes with both reviews or
                        on {formatDate(item.publishAt)}.
                      </p>
                    </div>
                    <Badge>
                      <LockKeyhole className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
                      Hidden
                    </Badge>
                  </CardContent>
                </Card>
              ))}
            </section>
          ) : null}

          {publishedReviews.length > 0 ? (
            <PublishedReviewsList reviews={publishedReviews} />
          ) : null}

          {isEmpty ? (
            <Card>
              <CardContent className="flex flex-wrap items-center justify-between gap-5 p-5 sm:p-6">
                <div className="min-w-0">
                  <h2 className="font-semibold">No reviews to show</h2>
                  <p className="mt-1 text-sm leading-5 text-zinc-500 dark:text-zinc-400">
                    Reviews appear here after a completed task’s payout is released.
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Button asChild size="sm">
                    <Link href="/dashboard">Back to dashboard</Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href="/tasks">Browse tasks</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : null}
        </div>

        <aside className="grid content-start gap-4">
          <Card>
            <CardContent className="grid gap-3 p-5">
              <h2 className="font-semibold">Your public rating</h2>
              {overview.averageRating === null ? (
                <div className="rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/60">
                  <p className="text-sm font-medium">No published rating yet</p>
                  <p className="mt-1 text-sm leading-5 text-zinc-500 dark:text-zinc-400">A rating appears after a completed task review is published.</p>
                </div>
              ) : (
                <div className="grid gap-4">
                  <div className="flex items-center justify-between gap-4 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-800/60">
                    <p className="flex items-center gap-2 text-3xl font-bold tabular-nums">
                      <Star
                        aria-hidden="true"
                        className="h-5 w-5 fill-[#FFC800] text-[#FFC800]"
                      />
                      {overview.averageRating.toFixed(1)}
                    </p>
                    <p className="text-right text-sm text-zinc-500 dark:text-zinc-400">
                      {overview.received.length} published<br />
                      {overview.received.length === 1 ? "review" : "reviews"}
                    </p>
                  </div>

                  <dl aria-label="Rating breakdown" className="grid gap-1.5 text-xs">
                    {ratingCounts.map(({ stars, count, percent }) => (
                      <div className="grid grid-cols-[2.25rem_minmax(0,1fr)_1.5rem] items-center gap-2" key={stars}>
                        <dt className="font-medium tabular-nums text-zinc-600 dark:text-zinc-400">
                          {stars} ★
                        </dt>
                        <dd className="h-2 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
                          <div
                            className="h-full rounded-full bg-[#FFC800] transition-all"
                            style={{ width: `${percent}%` }}
                          />
                        </dd>
                        <dd className="text-right tabular-nums text-zinc-500 dark:text-zinc-400">
                          {count}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <details className="group" open={overview.received.length === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 text-sm font-semibold text-zinc-900 dark:text-zinc-100 [&::-webkit-details-marker]:hidden">
                  <span>How reviews become public</span>
                  <ChevronDown
                    aria-hidden="true"
                    className="h-4 w-4 shrink-0 text-zinc-500 transition-transform group-open:rotate-180"
                  />
                </summary>
                <div className="grid gap-4 border-t border-zinc-200 px-5 pb-5 pt-4 dark:border-zinc-800">
                  <p className="text-sm leading-5 text-zinc-500 dark:text-zinc-400">
                    Both participants can review each completed task once.
                  </p>
                  <ol className="grid gap-3 text-sm">
                    <li className="flex items-start gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FFC800]/20 text-xs font-bold text-zinc-900 dark:text-[#FFD50D]">1</span>
                      <span><strong className="font-medium">Submit.</strong> Your review is saved immediately.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FFC800]/20 text-xs font-bold text-zinc-900 dark:text-[#FFD50D]">2</span>
                      <span><strong className="font-medium">Stay hidden.</strong> Neither review is shown while the other participant can still respond.</span>
                    </li>
                    <li className="flex items-start gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[#FFC800]/20 text-xs font-bold text-zinc-900 dark:text-[#FFD50D]">3</span>
                      <span><strong className="font-medium">Publish.</strong> Both reviews appear after both submit, or when the 14-day window closes.</span>
                    </li>
                  </ol>
                  <p className="border-t border-zinc-200 pt-3 text-xs leading-5 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    If a task is disputed, reviews stay locked until the dispute is resolved.
                  </p>
                </div>
              </details>
            </CardContent>
          </Card>
        </aside>
      </div>
    </AppShell>
  );
}
