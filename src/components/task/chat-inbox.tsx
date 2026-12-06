"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, Search, Send } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useViewer } from "@/components/viewer/viewer-provider";
import { useMarketplace } from "@/lib/mock-marketplace-store";
import { useMockTasks } from "@/lib/mock-task-store";
import { chatsForUser, lastMessage } from "@/lib/chat/demo";
import type { ChatMessageView, ChatSummary } from "@/lib/chat/service";
import { requestData } from "@/lib/marketplace/http";
import { shouldUseMarketplacePreview } from "@/lib/marketplace/preview";
import styles from "./chat-inbox.module.css";

type ViewerRole = "poster" | "tasker";
type Filter = "all" | "open" | "closed";

type InboxSummary = ChatSummary & { viewerRole: ViewerRole };

type InboxConversation = {
  id: string;
  taskId: string;
  taskTitle: string;
  participantName: string;
  viewerRole: ViewerRole;
  canPost: boolean;
  preview: string;
  updatedAt: string;
};

type InboxMessage = {
  id: string;
  senderName: string;
  body: string;
  createdAt: string;
  isMine: boolean;
  reported: boolean;
};

type ChatInboxFrameProps = {
  rows: InboxConversation[];
  messages: InboxMessage[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  loadingList: boolean;
  listError: string;
  onRetryList: () => void;
  loadingThread: boolean;
  threadError: string;
  onRetryThread: () => void;
  canPost: boolean;
  draft: string;
  onDraftChange: (value: string) => void;
  sending: boolean;
  feedback: string;
  onSend: (event: FormEvent<HTMLFormElement>) => void;
  onReport: (messageId: string) => void;
  guest?: boolean;
};

export function ChatInbox() {
  const { isPreview } = useViewer();
  return shouldUseMarketplacePreview(isPreview) ? <DemoChatInbox /> : <PersistentChatInbox />;
}

function InboxAppShell({ children }: { children: React.ReactNode }) {
  return (
    <AppShell
      title="Messages"
      description="Task conversations with Posters and Taskers."
      showHeader={false}
      showMobilePrimaryAction={false}
      shellClassName={styles.shell}
      contentClassName={`!mx-0 !max-w-none !min-h-0 !p-0 ${styles.chatMain}`}
    >
      {children}
    </AppShell>
  );
}

function DemoChatInbox() {
  const { viewer } = useViewer();
  const { chats, sendMessage, reportMessage } = useMarketplace();
  const { tasks } = useMockTasks();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const user = viewer.displayName;
  const mine = useMemo(() => user ? chatsForUser(chats, user) : [], [chats, user]);

  const rows = useMemo<InboxConversation[]>(() => {
    return mine.map((chat) => {
      const task = tasks.find((item) => item.id === chat.taskId);
      const role: ViewerRole = chat.opener === user ? "tasker" : "poster";
      const latest = lastMessage(chat);
      return {
        id: chat.id,
        taskId: chat.taskId,
        taskTitle: task?.title ?? "Task no longer in this preview",
        participantName: role === "tasker" ? chat.poster : chat.opener,
        viewerRole: role,
        canPost: task?.status === "open",
        preview: latest?.body ?? "No messages yet.",
        updatedAt: latest?.createdAt ?? chat.createdAt,
      };
    });
  }, [mine, tasks, user]);

  const selected = chats.find((chat) => chat.id === selectedId) ?? null;
  const selectedRow = rows.find((row) => row.id === selectedId) ?? null;
  const task = selected ? tasks.find((item) => item.id === selected.taskId) : null;
  const messages = selected && user
    ? selected.messages.map((message) => ({
        id: message.id,
        senderName: message.sender === user ? "You" : message.sender,
        body: message.body,
        createdAt: message.createdAt,
        isMine: message.sender === user,
        reported: message.reported,
      }))
    : [];

  function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || !task || !user || !draft.trim()) return;

    setSending(true);
    setFeedback("");
    const result = sendMessage({ task, chatId: selected.id, sender: user, body: draft });
    setSending(false);
    if (!result.ok) {
      setFeedback(result.reason);
      return;
    }
    setDraft("");
  }

  function handleReport(messageId: string) {
    if (!selected || !user || !window.confirm("Report this message for Admin review?")) return;
    const result = reportMessage({ chatId: selected.id, messageId, reporter: user });
    setFeedback(result.ok ? "Message marked for review in this preview." : result.reason);
  }

  if (!viewer.signedIn) {
    return (
      <InboxAppShell>
        <ChatInboxFrame
          rows={[]}
          messages={[]}
          selectedId={null}
          onSelect={() => undefined}
          loadingList={false}
          listError=""
          onRetryList={() => undefined}
          loadingThread={false}
          threadError=""
          onRetryThread={() => undefined}
          canPost={false}
          draft=""
          onDraftChange={() => undefined}
          sending={false}
          feedback=""
          onSend={(event) => event.preventDefault()}
          onReport={() => undefined}
          guest
        />
      </InboxAppShell>
    );
  }

  return (
    <InboxAppShell>
      <ChatInboxFrame
        rows={rows}
        messages={messages}
        selectedId={selectedId}
        onSelect={setSelectedId}
        loadingList={false}
        listError=""
        onRetryList={() => undefined}
        loadingThread={false}
        threadError=""
        onRetryThread={() => undefined}
        canPost={Boolean(selectedRow?.canPost)}
        draft={draft}
        onDraftChange={setDraft}
        sending={sending}
        feedback={feedback}
        onSend={handleSend}
        onReport={handleReport}
      />
    </InboxAppShell>
  );
}

function PersistentChatInbox() {
  const { viewer } = useViewer();
  const [chats, setChats] = useState<InboxSummary[] | null>(null);
  const [listError, setListError] = useState("");
  const [listRetry, setListRetry] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [thread, setThread] = useState<{ canPost: boolean; messages: ChatMessageView[] } | null>(null);
  const [threadError, setThreadError] = useState("");
  const [threadRetry, setThreadRetry] = useState(0);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [reported, setReported] = useState<Set<string>>(() => new Set());

  function selectConversation(id: string | null) {
    setSelectedId(id);
    setThread(null);
    setThreadError("");
    setFeedback("");
  }

  useEffect(() => {
    if (!viewer.signedIn) return;
    const controller = new AbortController();
    void requestData<InboxSummary[]>("/api/chats", { signal: controller.signal })
      .then((items) => {
        setChats(items);
        setSelectedId((current) => current ?? (
          window.matchMedia("(max-width: 767px)").matches ? null : items[0]?.id ?? null
        ));
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setListError(reason instanceof Error ? reason.message : "Could not load conversations.");
        }
      });
    return () => controller.abort();
  }, [viewer.signedIn, listRetry]);

  const selected = chats?.find((chat) => chat.id === selectedId) ?? null;
  const selectedTaskId = selected?.taskId ?? null;

  useEffect(() => {
    if (!selectedId || !selectedTaskId || !viewer.signedIn) return;

    const controller = new AbortController();
    void requestData<{ chat: ChatSummary; canPost: boolean; messages: ChatMessageView[] }>(
      `/api/chats/${encodeURIComponent(selectedId)}/messages`,
      { signal: controller.signal },
    )
      .then((result) => {
        setThread({
          canPost: result.canPost,
          messages: result.messages.map((message) => ({
            ...message,
            createdAt: new Date(String(message.createdAt)),
          })),
        });
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setThreadError(reason instanceof Error ? reason.message : "Could not load this conversation.");
        }
      });
    return () => controller.abort();
  }, [selectedId, selectedTaskId, viewer.signedIn, threadRetry]);

  const rows = useMemo<InboxConversation[]>(() => {
    return (chats ?? []).map((chat) => ({
      id: chat.id,
      taskId: chat.taskId,
      taskTitle: chat.taskTitle,
      participantName: chat.viewerRole === "poster"
        ? chat.openerName ?? "Tasker"
        : chat.posterName ?? "Poster",
      viewerRole: chat.viewerRole,
      canPost: chat.canPost,
      preview: chat.lastMessage?.body ?? "No messages yet.",
      updatedAt: String(chat.lastMessage?.createdAt ?? ""),
    }));
  }, [chats]);

  const messages = useMemo<InboxMessage[]>(() => {
    if (!thread || !selected) return [];
    const currentParticipantId = selected.viewerRole === "poster" ? selected.posterId : selected.openerId;
    return thread.messages.map((message) => ({
      id: message.id,
      senderName: message.senderId === currentParticipantId ? "You" : message.senderName ?? "Participant",
      body: message.body,
      createdAt: String(message.createdAt),
      isMine: message.senderId === currentParticipantId,
      reported: reported.has(message.id),
    }));
  }, [reported, selected, thread]);

  async function handleSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId || !draft.trim()) return;
    setSending(true);
    setFeedback("");
    try {
      const message = await requestData<ChatMessageView>(
        `/api/chats/${encodeURIComponent(selectedId)}/messages`,
        { method: "POST", body: JSON.stringify({ body: draft }) },
      );
      const normalized = { ...message, createdAt: new Date(String(message.createdAt)) };
      setThread((current) => current ? { ...current, messages: [...current.messages, normalized] } : current);
      setChats((current) => current?.map((chat) => chat.id === selectedId
        ? { ...chat, lastMessage: { body: message.body, senderId: message.senderId, createdAt: message.createdAt } }
        : chat) ?? null);
      setDraft("");
    } catch (reason) {
      setFeedback(reason instanceof Error ? reason.message : "Could not send this message.");
    } finally {
      setSending(false);
    }
  }

  async function handleReport(messageId: string) {
    if (!window.confirm("Report this message for Admin review?")) return;
    try {
      await requestData("/api/reports", {
        method: "POST",
        body: JSON.stringify({ messageId, reason: "Reported from the chat inbox." }),
      });
      setReported((current) => new Set(current).add(messageId));
      setFeedback("Message sent to Admin for review.");
    } catch (reason) {
      setFeedback(reason instanceof Error ? reason.message : "Could not report this message.");
    }
  }

  return (
    <InboxAppShell>
      <ChatInboxFrame
        rows={rows}
        messages={messages}
        selectedId={selectedId}
        onSelect={selectConversation}
        loadingList={viewer.signedIn && chats === null && !listError}
        listError={listError}
        onRetryList={() => {
          setChats(null);
          setListError("");
          setListRetry((count) => count + 1);
        }}
        loadingThread={Boolean(selectedId && selectedTaskId && !thread && !threadError)}
        threadError={threadError}
        onRetryThread={() => {
          setThread(null);
          setThreadError("");
          setThreadRetry((count) => count + 1);
        }}
        canPost={Boolean(thread?.canPost)}
        draft={draft}
        onDraftChange={setDraft}
        sending={sending}
        feedback={feedback}
        onSend={handleSend}
        onReport={handleReport}
        guest={!viewer.signedIn}
      />
    </InboxAppShell>
  );
}

function InboxHeading({ guest = false }: { guest?: boolean }) {
  return (
    <div className={styles.pageHeading}>
      <div>
        <h1 className={styles.pageTitle}>Messages</h1>
        <p className={styles.pageDescription}>Conversations stay attached to the task you’re discussing.</p>
      </div>
      <Link className={styles.pageAction} href={guest ? "/login" : "/tasks"}>
        {guest ? "Sign in" : "Browse tasks"}
      </Link>
    </div>
  );
}

function ChatInboxFrame(props: ChatInboxFrameProps) {
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const selected = props.rows.find((row) => row.id === props.selectedId) ?? null;
  const filteredRows = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    return props.rows.filter((row) => {
      if (filter === "open" && !row.canPost) return false;
      if (filter === "closed" && row.canPost) return false;
      if (!needle) return true;
      return `${row.participantName} ${row.taskTitle} ${row.preview}`.toLocaleLowerCase().includes(needle);
    });
  }, [filter, props.rows, query]);
  const openCount = props.rows.filter((row) => row.canPost).length;
  const closedCount = props.rows.length - openCount;

  if (props.guest) {
    return (
      <div className={styles.workspace}>
        <div className={styles.topbar}><span className={styles.topbarName}>TaskHive workspace</span><Link className={styles.topbarLink} href="/tasks">Browse tasks</Link></div>
        <section aria-label="Messages" className={`${styles.sheet} ${styles.guestSheet}`}>
          <InboxHeading guest />
          <div className={styles.gated}>
            <h2 className={styles.gatedTitle}>Sign in to see your conversations</h2>
            <p className={styles.gatedCopy}>Messages are private to the Poster and Tasker on each task.</p>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.workspace}>
      <div className={styles.topbar}>
        <span className={styles.topbarName}>TaskHive workspace</span>
      </div>
      <section aria-label="Messages" className={styles.sheet}>
        <InboxHeading />
        <div className={styles.grid} data-thread-open={selected ? "true" : "false"}>
          <section aria-label="Conversation list" className={styles.listPane}>
            <div className={styles.listToolbar}>
              <div aria-label="Filter conversations" className={styles.filterTabs}>
                {([
                  ["all", "All", props.rows.length],
                  ["open", "Open tasks", openCount],
                  ["closed", "Closed tasks", closedCount],
                ] as const).map(([value, label]) => (
                  <button
                    aria-pressed={filter === value}
                    className={styles.filterTab}
                    key={value}
                    onClick={() => setFilter(value)}
                    type="button"
                  >
                    {label}{value !== "all" ? ` ${value === "open" ? openCount : closedCount}` : ""}
                  </button>
                ))}
              </div>
              <label className={styles.searchBox}>
                <Search aria-hidden="true" size={15} />
                <span className="sr-only">Search conversations</span>
                <input
                  className={styles.searchInput}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search conversations"
                  type="search"
                  value={query}
                />
              </label>
            </div>
            <div className={styles.listCount}>
              <span>{filteredRows.length} {filteredRows.length === 1 ? "conversation" : "conversations"}</span>
              <span>{filter === "all" ? "All tasks" : filter === "open" ? "Open tasks" : "Closed tasks"}</span>
            </div>
            <div className={styles.conversationList}>
              {props.loadingList ? <LoadingConversationRows /> : null}
              {props.listError ? <><p className={styles.error} role="alert">{props.listError}</p><button className={styles.retryButton} onClick={props.onRetryList} type="button">Try again</button></> : null}
              {!props.loadingList && !props.listError && filteredRows.map((row) => (
                <button
                  aria-label={`Open conversation with ${row.participantName} about ${row.taskTitle}`}
                  aria-pressed={row.id === props.selectedId}
                  className={styles.conversation}
                  key={row.id}
                  onClick={() => props.onSelect(row.id)}
                  type="button"
                >
                  <span className={styles.participantName}>{row.participantName}</span>
                  <time className={styles.conversationTime} dateTime={row.updatedAt || undefined}>{inboxTimeLabel(row.updatedAt)}</time>
                  <span className={styles.conversationTask}>{row.taskTitle}</span>
                  <span className={styles.conversationPreview}>{row.preview}</span>
                </button>
              ))}
              {!props.loadingList && !props.listError && filteredRows.length === 0 ? (
                <div className={`${styles.emptyState} ${styles.emptyStateCentered}`}>
                  <h2 className={styles.emptyTitle}>{props.rows.length === 0 ? "No conversations yet" : "No conversations found"}</h2>
                  <p className={styles.emptyCopy}>
                    {props.rows.length === 0
                      ? "Message a Poster or Tasker from a task to start a conversation."
                      : "Try another name, task or message."}
                  </p>
                  {props.rows.length > 0 ? <button className={styles.retryButton} onClick={() => { setQuery(""); setFilter("all"); }} type="button">Clear search</button> : null}
                </div>
              ) : null}
            </div>
          </section>

          <section aria-label={selected ? `Conversation with ${selected.participantName}` : "Open conversation"} className={styles.threadPane}>
            {selected ? (
              <>
                <header className={styles.threadHeader}>
                  <div className={styles.threadHeaderMain}>
                    <button aria-label="Back to conversations" className={styles.backButton} onClick={() => props.onSelect(null)} type="button">
                      <ArrowLeft aria-hidden="true" size={17} />
                      <span>Back</span>
                    </button>
                    <div className={styles.threadIdentity}>
                      <h2 className={styles.threadName}>{selected.participantName}</h2>
                      <p className={styles.threadTask}>{selected.taskTitle}</p>
                      <p className={styles.threadMeta}>
                        {selected.canPost ? "Open for messages" : "Closed · read-only"} · Your role: {selected.viewerRole === "poster" ? "Poster" : "Tasker"}
                      </p>
                    </div>
                  </div>
                  <Link className={styles.threadTaskLink} href={`/tasks/${encodeURIComponent(selected.taskId)}#chat`}>View task</Link>
                </header>

                <div aria-live="polite" aria-relevant="additions" className={styles.messageList} role="log">
                  {props.loadingThread ? <LoadingMessages /> : null}
                  {props.threadError ? <><p className={styles.error} role="alert">{props.threadError}</p><button className={styles.retryButton} onClick={props.onRetryThread} type="button">Reload messages</button></> : null}
                  {!props.loadingThread && !props.threadError && props.messages.length === 0 ? (
                    <div className={`${styles.emptyState} ${styles.emptyStateCentered}`}>
                      <h3 className={styles.emptyTitle}>Start the conversation</h3>
                      <p className={styles.emptyCopy}>Ask a question about “{selected.taskTitle}” or share a useful update.</p>
                    </div>
                  ) : null}
                  {!props.loadingThread && !props.threadError && props.messages.map((message) => (
                    <article className={`${styles.message} ${message.isMine ? styles.messageMine : ""}`} key={message.id}>
                      <div className={styles.messageMeta}>
                        <span>{message.senderName}</span>
                        <time dateTime={message.createdAt}>{inboxTimeLabel(message.createdAt, true)}</time>
                      </div>
                      <p className={styles.messageText}>{message.body}</p>
                      {!message.isMine ? message.reported ? <p className={styles.detailsStatus}>Reported for review</p> : <button className={styles.reportButton} onClick={() => props.onReport(message.id)} type="button">Report message</button> : null}
                    </article>
                  ))}
                </div>

                {props.feedback ? <p className={styles.threadFeedback} role="status">{props.feedback}</p> : null}
                {props.canPost ? (
                  <form className={styles.composer} onSubmit={props.onSend}>
                    <label className={styles.composerField}>
                      <span className={styles.composerLabel}>Message</span>
                      <textarea
                        className={styles.composerInput}
                        maxLength={2000}
                        onChange={(event) => props.onDraftChange(event.target.value)}
                        placeholder="Write a message about this task"
                        value={props.draft}
                      />
                    </label>
                    <button className={styles.sendButton} disabled={props.sending || !props.draft.trim()} type="submit">
                      <Send aria-hidden="true" size={15} />
                      <span>{props.sending ? "Sending…" : "Send"}</span>
                    </button>
                  </form>
                ) : props.loadingThread || props.threadError ? null : (
                  <p className={styles.threadNotice}>This task is closed. You can read the conversation, but can’t send new messages.</p>
                )}
              </>
            ) : (
              <div className={`${styles.emptyState} ${styles.emptyStateCentered}`}>
                <h2 className={styles.emptyTitle}>{props.rows.length ? "Choose a conversation" : "Your messages will appear here"}</h2>
                <p className={styles.emptyCopy}>{props.rows.length ? "Select a task thread from the list to read and reply." : "When you message someone about a task, the full thread will be available here."}</p>
              </div>
            )}
          </section>

          <aside aria-label="Task details" className={styles.detailsPane}>
            {selected ? (
              <>
                <h2 className={styles.detailsTitle}>Task context</h2>
                <p className={styles.detailsTask}>{selected.taskTitle}</p>
                <p className={styles.detailsStatus}>{selected.canPost ? "Open for messages" : "Closed · read-only"}</p>
                <hr className={styles.detailsDivider} />
                <p className={styles.detailsLabel}>Your role</p>
                <p className={styles.detailsRole}>{selected.viewerRole === "poster" ? "Poster" : "Tasker"}</p>
                <Link className={styles.taskLink} href={`/tasks/${encodeURIComponent(selected.taskId)}#chat`}>
                  <span>Open task</span><ExternalLink aria-hidden="true" size={14} />
                </Link>
              </>
            ) : (
              <>
                <h2 className={styles.detailsTitle}>Task context</h2>
                <p className={styles.detailsStatus}>Choose a conversation to see the task it belongs to.</p>
              </>
            )}
          </aside>
        </div>
      </section>
    </div>
  );
}

function LoadingConversationRows() {
  return (
    <div aria-label="Loading conversations" className={styles.loadingRows} role="status">
      {[0, 1, 2].map((index) => (
        <div className={styles.loadingRow} key={index}>
          <span className={styles.loadingLine} style={{ width: `${48 + index * 8}%` }} />
          <span className={styles.loadingLine} style={{ width: `${70 - index * 7}%` }} />
        </div>
      ))}
    </div>
  );
}

function LoadingMessages() {
  return (
    <div aria-label="Loading messages" className={styles.loadingRows} role="status">
      {[0, 1, 2].map((index) => (
        <div className={styles.loadingRow} key={index}>
          <span className={styles.loadingLine} style={{ width: `${52 + index * 9}%` }} />
        </div>
      ))}
    </div>
  );
}

function inboxTimeLabel(value: string, includeTime = false) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  const dateKey = date.toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  const todayKey = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  const yesterdayKey = new Date(Date.now() - 24 * 60 * 60 * 1000).toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });
  const time = date.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
  if (includeTime) {
    if (dateKey === todayKey) return time;
    if (dateKey === yesterdayKey) return `Yesterday · ${time}`;
    return date.toLocaleString("en-PH", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
  }
  if (dateKey === todayKey) return time;
  if (dateKey === yesterdayKey) return "Yesterday";
  return date.toLocaleDateString("en-PH", { month: "short", day: "numeric", timeZone: "Asia/Manila" });
}
