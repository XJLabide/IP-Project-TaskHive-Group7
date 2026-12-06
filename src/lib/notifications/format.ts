export type NotificationCategory = "all" | "messages" | "applications" | "assignments" | "support";

export function notificationCategory(type: string): Exclude<NotificationCategory, "all"> | "other" {
  if (type.startsWith("chat.")) return "messages";
  if (type.startsWith("application.")) return "applications";
  if (type.startsWith("assignment.") || type.startsWith("payment.") || type.startsWith("completion.")) {
    return "assignments";
  }
  if (type.startsWith("support.") || type.startsWith("report.")) return "support";
  return "other";
}

export function formatNotificationBody(body: string | null): string | null {
  if (!body) return null;
  return body.replace(/\bSign in to /gi, "Open this update to ");
}

export function formatFullTimestamp(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : new Intl.DateTimeFormat("en-PH", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

export function formatRelativeTimestamp(value: string, now: Date = new Date()): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";

  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 0) return formatFullTimestamp(value);

  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return formatFullTimestamp(value);
}

