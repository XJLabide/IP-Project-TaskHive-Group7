import type { ReactNode } from "react";

/**
 * Two-pane composer: the editable sections scroll on the left, while the
 * preview and estimate stay in view on the right from xl up.
 */
export function ComposerShell({
  children,
  rail,
}: {
  children: ReactNode;
  rail: ReactNode;
}) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px] xl:items-start">
      <div className="grid min-w-0 gap-4">{children}</div>
      <aside className="hidden xl:sticky xl:top-6 xl:block xl:max-h-[calc(100dvh-3rem)] xl:overflow-y-auto xl:overscroll-contain xl:pr-1">
        <div className="grid gap-4 pb-2">{rail}</div>
      </aside>
    </div>
  );
}
