import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RailCard } from "./rail-card";
import { formatChatTime } from "@/lib/chat/demo";
import type { DashboardActivity } from "@/lib/dashboard/data";
import type { UnreadMessages } from "./use-unread-messages";

/** The three latest task conversations, with the unread count in the header. */
export function MessagesCard({
  messages,
  unread,
  unreadState,
  onRetry,
}: {
  messages: DashboardActivity[];
  unread: number | null;
  unreadState: UnreadMessages["state"];
  onRetry: () => void;
}) {
  const badge =
    unreadState === "error" ? (
      <Button onClick={onRetry} size="sm" type="button" variant="outline">
        Retry
      </Button>
    ) : unreadState === "ready" && unread ? (
      <span className="rounded-full bg-[#FFC800]/20 px-2.5 py-1 text-xs font-semibold tabular-nums text-zinc-800 dark:bg-[#FFC800]/15 dark:text-[#FFD50D]">
        {unread} unread
      </span>
    ) : null;

  return (
    <RailCard action={badge} icon={MessageSquare} id="messages" title="Recent messages">
      {messages.length === 0 ? (
        <p className="px-5 py-4 text-sm leading-6 text-zinc-500 dark:text-zinc-400">
          Your task messages will appear here.
        </p>
      ) : (
        <ul className="divide-y divide-zinc-200 dark:divide-zinc-800">
          {messages.map((message) => (
            <li key={message.id}>
              <Link
                className="block px-5 py-3 transition-colors hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] focus-visible:ring-inset dark:hover:bg-zinc-800/50"
                href={message.href}
              >
                <p className="line-clamp-2 text-sm leading-5 text-zinc-800 dark:text-zinc-200">
                  {message.description}
                </p>
                <p className="mt-1 truncate text-xs text-zinc-500 dark:text-zinc-400">
                  {message.taskTitle} · {formatChatTime(message.createdAt)}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="border-t border-zinc-200 px-5 py-3 dark:border-zinc-800">
        <Link
          className="inline-flex items-center gap-1 text-sm font-semibold text-zinc-700 underline-offset-4 hover:text-[#D19300] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD50D] dark:text-zinc-300 dark:hover:text-[#FFD50D]"
          href="/chats"
        >
          Open inbox
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </RailCard>
  );
}
