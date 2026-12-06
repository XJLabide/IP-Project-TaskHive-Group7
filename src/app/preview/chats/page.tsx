import { ChatInbox } from "@/components/task/chat-inbox";
import { notFound } from "next/navigation";

export default function PreviewChatsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <ChatInbox />;
}
