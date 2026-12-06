/** Loading state that mirrors the dashboard's final grid. */
export function DashboardSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-6" role="status">
      <span className="sr-only">Loading your dashboard…</span>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div
            aria-hidden="true"
            className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-white motion-reduce:animate-none dark:border-zinc-800 dark:bg-zinc-900"
            key={index}
          />
        ))}
      </div>
      <div
        aria-hidden="true"
        className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-white motion-reduce:animate-none dark:border-zinc-800 dark:bg-zinc-900"
      />
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.9fr)_minmax(18rem,1fr)]">
        <div aria-hidden="true" className="grid gap-3">
          {[0, 1, 2, 3, 4].map((index) => (
            <div
              className="h-20 animate-pulse rounded-2xl border border-zinc-200 bg-white motion-reduce:animate-none dark:border-zinc-800 dark:bg-zinc-900"
              key={index}
            />
          ))}
        </div>
        <div aria-hidden="true" className="grid gap-4">
          {[0, 1, 2].map((index) => (
            <div
              className="h-40 animate-pulse rounded-2xl border border-zinc-200 bg-white motion-reduce:animate-none dark:border-zinc-800 dark:bg-zinc-900"
              key={index}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
