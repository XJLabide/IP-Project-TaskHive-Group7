import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { gateMessage } from "@/lib/viewer/presentation";
import type { DenialCode } from "@/lib/domain/access";

/**
 * Explains a blocked action in place, with the next step instead of a dead end.
 * `compact` keeps the same copy inside an existing card instead of nesting one.
 */
export function GateNotice({
  code,
  className,
  compact = false,
}: {
  code: DenialCode;
  className?: string;
  compact?: boolean;
}) {
  const message = gateMessage(code);

  const content = (
    <div className="grid gap-3">
      <p className="flex items-center gap-2 text-sm font-bold">
        <LockKeyhole className="h-4 w-4 text-[#D19300] dark:text-[#FFD50D]" />
        {message.title}
      </p>
      <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-300">{message.body}</p>
      <Button asChild className="w-fit" size="sm">
        <Link href={message.action.href}>{message.action.label}</Link>
      </Button>
    </div>
  );

  if (compact) {
    return (
      <div
        className={cn(
          "rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900/60",
          className,
        )}
      >
        {content}
      </div>
    );
  }

  return (
    <Card className={className}>
      <CardContent className="p-5">{content}</CardContent>
    </Card>
  );
}
