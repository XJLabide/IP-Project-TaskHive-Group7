import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

/**
 * Chrome for guest-facing marketplace pages: the same header and footer as
 * Home, so browsing tasks continues the public site sequence instead of
 * dropping visitors into the signed-in workspace.
 */
export function PublicShell({
  title,
  description,
  active = "tasks",
  breadcrumb,
  showHeader = true,
  children,
}: {
  title: string;
  description: string;
  active?: "home" | "tasks" | "map" | null;
  breadcrumb?: { href: string; label: string };
  showHeader?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-white text-zinc-950 transition-colors duration-200 dark:bg-zinc-950 dark:text-zinc-50">
      <SiteHeader active={active ?? undefined} />
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-4 py-10 md:px-8 lg:px-12">
        {breadcrumb ? (
          <nav aria-label="Breadcrumb" className="mb-6 flex min-w-0 items-center gap-2 text-sm">
            <Link
              className="shrink-0 font-medium text-zinc-500 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-400 dark:hover:text-zinc-50"
              href={breadcrumb.href}
            >
              {breadcrumb.label}
            </Link>
            <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-zinc-400" />
            <span aria-current="page" className="truncate font-semibold text-zinc-950 dark:text-zinc-50">
              {title}
            </span>
          </nav>
        ) : showHeader ? (
          <header className="mb-8">
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#D19300] dark:text-[#FFD50D]">
              TaskHive marketplace
            </p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600 dark:text-zinc-300">
              {description}
            </p>
          </header>
        ) : null}
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
