export function AdminSectionSkeleton({ title }: { title: string }) {
  return (
    <section aria-busy="true" className="min-w-0 rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900" role="status">
      <h2 className="text-lg font-bold">{title}</h2>
      <span className="sr-only">Loading {title.toLowerCase()}…</span>
      <div aria-hidden="true" className="mt-4 grid gap-3">
        {[0, 1].map((row) => (
          <div className="h-24 rounded-xl bg-zinc-100 motion-safe:animate-pulse dark:bg-zinc-800" key={row} />
        ))}
      </div>
    </section>
  );
}
