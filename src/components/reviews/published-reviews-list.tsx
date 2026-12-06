"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Stars } from "@/components/reviews/stars";
import { Card, CardContent } from "@/components/ui/card";
import { formatChatTime } from "@/lib/chat/demo";

export type PublishedReviewItem = {
  id: string;
  taskId: string;
  taskTitle: string;
  reviewer: string;
  rating: number;
  comment: string | null;
  publishedAt: string | null;
};

type SortMode = "newest" | "highest" | "lowest";

function reviewerInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function PublishedReviewsList({ reviews }: { reviews: PublishedReviewItem[] }) {
  const [sort, setSort] = useState<SortMode>("newest");

  const sorted = useMemo(() => {
    const copy = [...reviews];
    if (sort === "highest") {
      copy.sort((a, b) => b.rating - a.rating || (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    } else if (sort === "lowest") {
      copy.sort((a, b) => a.rating - b.rating || (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    } else {
      copy.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    }
    return copy;
  }, [reviews, sort]);

  return (
    <section aria-labelledby="review-received-title" className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#D19300] dark:text-[#FFD50D]">
            Published
          </p>
          <h2 className="mt-1 text-xl font-bold tracking-tight" id="review-received-title">
            Reviews about you
          </h2>
        </div>

        {reviews.length > 1 ? (
          <div aria-label="Sort published reviews" className="inline-flex rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-800 dark:bg-zinc-900" role="group">
            {(
              [
                ["newest", "Newest"],
                ["highest", "Highest"],
                ["lowest", "Lowest"],
              ] as const
            ).map(([value, label]) => (
              <button
                aria-pressed={sort === value}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors ${
                  sort === value
                    ? "bg-[#FFC800] text-zinc-950"
                    : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
                key={value}
                onClick={() => setSort(value)}
                type="button"
              >
                {label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {sorted.map((review) => (
        <Card key={review.id}>
          <CardContent className="grid gap-3 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div
                  aria-hidden="true"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-zinc-900 text-xs font-bold text-white dark:bg-zinc-100 dark:text-zinc-950"
                >
                  {reviewerInitials(review.reviewer)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{review.reviewer}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    <Link
                      className="inline-flex items-center gap-0.5 font-medium text-zinc-700 underline-offset-4 hover:text-[#B77900] hover:underline dark:text-zinc-300 dark:hover:text-[#FFD50D]"
                      href={`/tasks/${encodeURIComponent(review.taskId)}`}
                    >
                      {review.taskTitle}
                      <ArrowUpRight aria-hidden="true" className="h-3 w-3" />
                    </Link>
                    {review.publishedAt ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatChatTime(review.publishedAt)}</span>
                      </>
                    ) : null}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Stars rating={review.rating} />
                <span className="text-xs font-bold tabular-nums text-zinc-700 dark:text-zinc-300">
                  {review.rating.toFixed(1)}
                </span>
              </div>
            </div>

            <div className="border-t border-zinc-100 pt-3 dark:border-zinc-800/80">
              {review.comment?.trim() ? (
                <p className="text-sm leading-6 text-zinc-700 dark:text-zinc-200">
                  {review.comment}
                </p>
              ) : (
                <p className="text-sm italic text-zinc-400 dark:text-zinc-500">
                  No written comment
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </section>
  );
}

