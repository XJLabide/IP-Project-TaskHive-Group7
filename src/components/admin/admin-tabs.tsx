"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { AdminSectionSkeleton } from "@/components/admin/admin-section-skeleton";

type Tab = { id: string; label: string; href: string };

export function AdminTabs({ activeSection, tabs, children }: { activeSection: string; tabs: Tab[]; children: ReactNode }) {
  const [pendingSection, setPendingSection] = useState<string | null>(null);
  const selectedSection = pendingSection ?? activeSection;
  const selectedLabel = tabs.find((tab) => tab.id === selectedSection)?.label ?? "Admin section";

  return (
    <>
      <nav aria-label="Admin sections" className="flex gap-1 overflow-x-auto border-b border-zinc-200 pb-px dark:border-zinc-800">
        {tabs.map((tab) => (
          <Link
            aria-current={selectedSection === tab.id ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] ${selectedSection === tab.id ? "border-[#D19300] text-zinc-950 dark:border-[#FFD50D] dark:text-zinc-50" : "border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"}`}
            href={tab.href}
            key={tab.id}
            onClick={(event) => {
              if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              setPendingSection(tab.id === activeSection ? null : tab.id);
            }}
            scroll={false}
          >
            {tab.label}
          </Link>
        ))}
      </nav>
      <div aria-label={selectedLabel} className="min-w-0">
        {selectedSection === activeSection ? children : <AdminSectionSkeleton title={selectedLabel} />}
      </div>
    </>
  );
}
