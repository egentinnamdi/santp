"use client";

import { Check, FileText, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { SPRING_SNAPPY, STANDARD_EASE } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate, usePhase } from "@/components/providers/phase-provider";
import {
  ApiError,
  type ChatConversationSummary,
  type ChatMessageItem,
  chatsApi,
} from "@/lib/api";
import { getCached, invalidateCache, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const QUICK_ATTACHMENTS = [
  { label: "Lab 2 Wiring Diagram.pdf", note: "Shared Lab 2 Wiring Diagram.pdf" },
  { label: "Study Circle Notes.docx", note: "Shared Study Circle Notes.docx" },
  { label: "Prototype Screens.fig", note: "Shared Prototype Screens.fig" },
];

function getDayLabel(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  );
  const startOfMsg = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfMsg.getTime()) / 86_400_000
  );
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Yesterday";
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function mergeUniqueMessages(
  existing: ChatMessageItem[],
  incoming: ChatMessageItem[]
): ChatMessageItem[] {
  const byId = new Map<string, ChatMessageItem>();
  for (const m of existing) byId.set(m.id, m);
  for (const m of incoming) {
    // Drop optimistic duplicate if server persisted message matches
    for (const [key, val] of byId.entries()) {
      if (
        key.startsWith("temp-") &&
        val.isMe &&
        m.isMe &&
        val.body === m.body
      ) {
        byId.delete(key);
      }
    }
    byId.set(m.id, m);
  }
  return Array.from(byId.values()).sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
}

function ChatThreadContent() {
  const params = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isPhaseEnabled } = usePhase();
  const phase6Live = isPhaseEnabled(6);

  const slug = params?.slug ?? "";
  const prefillText = searchParams.get("prefill") ?? "";

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const latestCursorRef = useRef<string>(new Date(0).toISOString());

  const [conversation, setConversation] =
    useState<ChatConversationSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(prefillText);
  const [pendingAttachment, setPendingAttachment] = useState<string | null>(
    null
  );
  const [attachOpen, setAttachOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [responding, setResponding] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2600);
  }, []);

  const scrollToBottom = useCallback((smooth = false) => {
    window.requestAnimationFrame(() => {
      scrollEndRef.current?.scrollIntoView({
        behavior: smooth ? "smooth" : "auto",
      });
    });
  }, []);

  // Load initial thread (0ms from cache + live sync)
  useEffect(() => {
    if (!slug) return;
    let active = true;

    (async () => {
      const cachedThread = getCached<{
        conversation: ChatConversationSummary;
        messages: ChatMessageItem[];
      }>(`chat:thread:${slug}`);
      const cachedMeta = getCached<ChatConversationSummary>(`chat:meta:${slug}`);

      if (active && cachedThread) {
        setConversation(cachedThread.conversation);
        setMessages(cachedThread.messages);
        if (cachedThread.messages.length > 0) {
          latestCursorRef.current =
            cachedThread.messages[cachedThread.messages.length - 1].createdAt;
        }
        setLoading(false);
        scrollToBottom(false);
      } else if (active && cachedMeta) {
        setConversation(cachedMeta);
      }

      try {
        const res = await chatsApi.getThread(slug);
        if (!active) return;
        setConversation(res.conversation);
        setMessages(res.messages);
        latestCursorRef.current =
          res.messages.length > 0
            ? res.messages[res.messages.length - 1].createdAt
            : new Date().toISOString();
        setCached(`chat:thread:${slug}`, res);
        setCached(`chat:meta:${slug}`, res.conversation);
        invalidateCache("chats:inbox");
        scrollToBottom(false);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          showToast("Please sign in to open chats.");
          router.replace("/login");
        } else {
          showToast("Could not load this conversation.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [slug, router, scrollToBottom, showToast]);

  // Real-Time Server-Sent Events Stream (sub-second live delivery)
  useEffect(() => {
    if (!slug || loading || !phase6Live) return;

    let es: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      const url = chatsApi.getThreadStreamUrl(slug, latestCursorRef.current);
      es = new EventSource(url, { withCredentials: true });

      es.addEventListener("messages", (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            messages: ChatMessageItem[];
            cursor: string;
          };
          if (payload.cursor) {
            latestCursorRef.current = payload.cursor;
          }
          if (payload.messages.length > 0) {
            setMessages((prev) => {
              const merged = mergeUniqueMessages(prev, payload.messages);
              if (conversation) {
                setCached(`chat:thread:${slug}`, {
                  conversation,
                  messages: merged,
                });
              }
              return merged;
            });
            if (payload.messages.some((m) => !m.isMe)) {
              triggerHaptic(8);
            }
            scrollToBottom(true);
          }
        } catch {
          // Ignore malformed event
        }
      });

      es.addEventListener("meta", (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            conversation?: ChatConversationSummary;
          };
          if (payload.conversation) {
            setConversation(payload.conversation);
            setCached(`chat:meta:${slug}`, payload.conversation);
          }
        } catch {
          // Ignore malformed meta event
        }
      });

      es.addEventListener("reconnect", (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            cursor?: string;
          };
          if (payload.cursor) latestCursorRef.current = payload.cursor;
        } catch {
          // Ignore
        }
        es?.close();
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 250);
        }
      });

      es.onerror = () => {
        es?.close();
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      es?.close();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
    };
  }, [slug, loading, phase6Live, conversation, scrollToBottom]);

  // Group messages by day
  const groupedMessages = useMemo(() => {
    const groups: Array<{ day: string; items: ChatMessageItem[] }> = [];
    for (const msg of messages) {
      const day = getDayLabel(msg.createdAt);
      const last = groups[groups.length - 1];
      if (!last || last.day !== day) {
        groups.push({ day, items: [msg] });
      } else {
        last.items.push(msg);
      }
    }
    return groups;
  }, [messages]);

  const handleRespondInThread = async (action: "accept" | "reject") => {
    if (!conversation || responding) return;
    triggerHaptic(10);
    setResponding(true);
    try {
      const res = await chatsApi.respondToRequest(conversation.slug, action);
      invalidateCache("chats:inbox");
      if (action === "accept") {
        setConversation(res.conversation);
        setCached(`chat:meta:${slug}`, res.conversation);
        showToast(`${conversation.title} added to your chat list.`);
      } else {
        showToast(`Declined chat from ${conversation.title}.`);
        router.replace("/chats");
      }
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Could not update request."
      );
    } finally {
      setResponding(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text =
      draft.trim() ||
      (pendingAttachment ? `Shared ${pendingAttachment}` : "");
    if (!text || sending || !slug) return;

    triggerHaptic(8);
    const optimisticId = `temp-${Date.now()}`;
    const optimisticMsg: ChatMessageItem = {
      id: optimisticId,
      conversationId: conversation?.id ?? "",
      senderUserId: "me",
      senderName: "You",
      senderInitials: "ME",
      isMe: true,
      body: text,
      attachmentLabel: pendingAttachment,
      createdAt: new Date().toISOString(),
    };

    const attachmentToSend = pendingAttachment;
    setMessages((prev) => [...prev, optimisticMsg]);
    setDraft("");
    setPendingAttachment(null);
    scrollToBottom(true);

    setSending(true);
    try {
      const res = await chatsApi.sendMessage(slug, {
        body: text,
        attachmentLabel: attachmentToSend,
      });
      latestCursorRef.current = res.message.createdAt;
      setMessages((prev) =>
        mergeUniqueMessages(
          prev.filter((m) => m.id !== optimisticId),
          [res.message]
        )
      );
      invalidateCache("chats:inbox");
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setDraft(text);
      if (err instanceof ApiError && err.status === 401) {
        showToast("Please sign in to send messages.");
        router.push("/login");
      } else {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not send message right now."
        );
      }
    } finally {
      setSending(false);
    }
  };

  const headerSubtitle = conversation?.peerUser
    ? conversation.peerUser.isOnline
      ? "Active now"
      : "Offline"
    : "";

  return (
    <PhaseGate minPhase={5} title="Chats Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/chats"
        className="relative"
      >
        {/* Fixed Top Chat Header */}
        <header className="native-chrome pwa-safe-top z-30 flex shrink-0 items-center justify-between gap-2 border-b border-[#e6e9f0] bg-white/95 px-6 pb-3 backdrop-blur-md">
          <button
            type="button"
            aria-label="Back to chats"
            onClick={() => {
              triggerHaptic(6);
              router.back();
            }}
            className="native-press flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
          >
            <Image
              src="/assets/learn/icon-back.svg"
              alt=""
              width={24}
              height={24}
              unoptimized
              className="size-[24px]"
            />
          </button>

          <div className="min-w-0 flex-1 px-1 text-center">
            <h1 className="truncate text-[16px] font-bold leading-tight text-[#111111]">
              {conversation?.title ?? "Chat"}
            </h1>
            {headerSubtitle && (
              <p className="mt-0.5 flex items-center justify-center gap-1.5 text-[11px] font-medium text-[#5b6472]">
                {conversation?.peerUser?.isOnline && (
                  <span className="size-1.5 rounded-full bg-[#22a052]" />
                )}
                <span className="truncate">{headerSubtitle}</span>
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/home"
              aria-label="Home"
              onClick={() => triggerHaptic(6)}
              className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/learn/icon-home.svg"
                alt=""
                width={20}
                height={20}
                unoptimized
                className="size-[20px]"
              />
            </Link>

            {conversation?.avatarUrl ? (
              <div className="relative size-[40px] overflow-hidden rounded-full bg-[#f4f6fb]">
                <Image
                  src={conversation.avatarUrl}
                  alt={conversation.title}
                  fill
                  unoptimized
                  className="object-cover"
                />
              </div>
            ) : (
              <div
                className="flex size-[40px] items-center justify-center rounded-full text-[12px] font-extrabold text-white"
                style={{
                  backgroundColor: conversation?.avatarColor ?? "#0a47c2",
                }}
              >
                {conversation?.avatarInitials ?? "CH"}
              </div>
            )}
          </div>
        </header>

        {/* Scrollable Message Stream */}
        <div className="native-scroll min-h-0 flex-1 px-6 pb-6 pt-5">
          {loading ? (
            <div className="space-y-4">
              <div className="h-11 w-44 animate-pulse rounded-[20px] bg-[#f4f6fb]" />
              <div className="ml-auto h-11 w-48 animate-pulse rounded-[20px] bg-[#eaf0fd]" />
            </div>
          ) : groupedMessages.length === 0 ? (
            <div className="flex min-h-[55vh] flex-col items-center justify-center text-center">
              <div
                className="flex size-16 items-center justify-center rounded-full text-[18px] font-extrabold text-white"
                style={{
                  backgroundColor: conversation?.avatarColor ?? "#0a47c2",
                }}
              >
                {conversation?.avatarInitials ?? "CH"}
              </div>
              <p className="mt-4 text-[16px] font-extrabold text-[#071a52]">
                {conversation?.title ?? "New conversation"}
              </p>
              <p className="mt-1 max-w-[240px] text-[12px] text-[#5b6472]">
                Send your first message below — replies stream in real time.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {groupedMessages.map((group) => (
                <div key={group.day} className="space-y-3.5">
                  <p className="text-center text-[11px] font-bold text-[#5b6472]">
                    {group.day}
                  </p>

                  {group.items.map((msg) => {
                    const showSender =
                      !msg.isMe && conversation?.conversationType === "group";
                    return (
                      <motion.div
                        key={msg.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16, ease: STANDARD_EASE }}
                        className={cn(
                          "flex flex-col",
                          msg.isMe ? "items-end" : "items-start"
                        )}
                      >
                        {showSender && (
                          <span className="mb-1 pl-3.5 text-[11px] font-bold text-[#0a47c2]">
                            {msg.senderName}
                          </span>
                        )}

                        <div
                          className={cn(
                            "max-w-[82%] px-4 py-3 text-[13px] font-medium leading-[1.45]",
                            msg.isMe
                              ? "rounded-[20px] rounded-br-[6px] bg-[#0a47c2] text-white"
                              : "rounded-[20px] rounded-bl-[6px] bg-[#f4f6fb] text-[#111111]"
                          )}
                        >
                          {msg.attachmentLabel && (
                            <div
                              className={cn(
                                "mb-2 flex items-center gap-2 rounded-[12px] px-2.5 py-1.5 text-[11px] font-bold",
                                msg.isMe
                                  ? "bg-white/15 text-white"
                                  : "bg-white text-[#071a52]"
                              )}
                            >
                              <FileText className="size-3.5 shrink-0" />
                              <span className="truncate">
                                {msg.attachmentLabel}
                              </span>
                            </div>
                          )}
                          <p className="whitespace-pre-wrap break-words">
                            {msg.body}
                          </p>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
          <div ref={scrollEndRef} />
        </div>

        {/* Fixed Bottom Message Composer or Accept/Reject Controls */}
        {conversation?.isIncomingRequest ? (
          <div className="native-chrome pwa-safe-bottom z-30 flex shrink-0 items-center justify-center gap-5 border-t border-[#f0f2f7] bg-white/95 px-6 pt-3.5 backdrop-blur-md">
            <button
              type="button"
              disabled={responding}
              aria-label="Accept chat"
              onClick={() => void handleRespondInThread("accept")}
              className="native-press flex size-[48px] cursor-pointer items-center justify-center rounded-full bg-[#2e9e2e] text-white shadow-sm disabled:opacity-50"
            >
              <Check className="size-5 stroke-[2.8]" />
            </button>
            <button
              type="button"
              disabled={responding}
              aria-label="Reject chat"
              onClick={() => void handleRespondInThread("reject")}
              className="native-press flex size-[48px] cursor-pointer items-center justify-center rounded-full bg-[#d92d20] text-white shadow-sm disabled:opacity-50"
            >
              <X className="size-5 stroke-[2.8]" />
            </button>
          </div>
        ) : (
        <form
          onSubmit={(e) => void handleSend(e)}
          className="native-chrome pwa-safe-bottom z-30 shrink-0 border-t border-[#f0f2f7] bg-white/95 px-6 pt-3 backdrop-blur-md"
        >
          {pendingAttachment && (
            <div className="mb-2 flex items-center justify-between rounded-[12px] bg-[#eaf0fd] px-3 py-1.5 text-[11px] font-bold text-[#0a47c2]">
              <span className="flex items-center gap-1.5 truncate">
                <FileText className="size-3.5 shrink-0" />
                {pendingAttachment}
              </span>
              <button
                type="button"
                aria-label="Remove attachment"
                onClick={() => setPendingAttachment(null)}
                className="ml-2 cursor-pointer p-0.5"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Attach file"
              onClick={() => {
                triggerHaptic(6);
                setAttachOpen(true);
              }}
              className="native-press flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
            >
              <Image
                src="/assets/chats/icon-plus.svg"
                alt=""
                width={22}
                height={22}
                unoptimized
                className="size-[22px]"
              />
            </button>

            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Message"
              className="h-[52px] min-w-0 flex-1 rounded-[26px] bg-[#f4f6fb] px-4.5 text-[13px] text-[#111111] outline-none placeholder:text-[#5b6472] focus:ring-2 focus:ring-[#0a47c2]/20"
            />

            <button
              type="submit"
              disabled={(!draft.trim() && !pendingAttachment) || sending}
              aria-label="Send message"
              className="native-press flex size-[52px] shrink-0 cursor-pointer items-center justify-center rounded-[26px] bg-[#0a47c2] disabled:opacity-50"
            >
              <Image
                src="/assets/news/icon-send.svg"
                alt=""
                width={24}
                height={24}
                unoptimized
                className="size-[24px]"
              />
            </button>
          </div>
        </form>
        )}

        {/* Quick Attachment Sheet */}
        <AnimatePresence>
          {attachOpen && (
            <motion.div
              key="chat-attach-sheet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setAttachOpen(false)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3"
            >
              <motion.div
                initial={{ y: 50, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 50, opacity: 0 }}
                transition={SPRING_SNAPPY}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[406px] rounded-[24px] bg-white px-5 pb-5 pt-4 shadow-2xl"
                style={{
                  marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 6px)",
                }}
              >
                <div className="mx-auto mb-3.5 h-1 w-10 rounded-full bg-[#e6e9f0]" />
                <p className="text-[16px] font-extrabold text-[#071a52]">
                  Attach study file
                </p>
                <p className="mt-0.5 text-[12px] text-[#5b6472]">
                  Pick a campus file to attach to your message.
                </p>

                <div className="mt-4 space-y-2">
                  {QUICK_ATTACHMENTS.map((file) => (
                    <button
                      key={file.label}
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        setPendingAttachment(file.label);
                        if (!draft.trim()) setDraft(file.note);
                        setAttachOpen(false);
                        inputRef.current?.focus();
                      }}
                      className="native-press flex w-full cursor-pointer items-center gap-3 rounded-[14px] bg-[#f4f6fb] px-3.5 py-3 text-left"
                    >
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#eaf0fd] text-[#0a47c2]">
                        <FileText className="size-4" />
                      </div>
                      <span className="truncate text-[13px] font-bold text-[#111111]">
                        {file.label}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setAttachOpen(false)}
                  className="native-press mt-4 flex h-[48px] w-full cursor-pointer items-center justify-center rounded-[14px] bg-[#eaf0fd] text-[14px] font-bold text-[#0a47c2]"
                >
                  Cancel
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key="thread-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}

export default function ChatThreadPage() {
  return (
    <Suspense
      fallback={
        <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
          <div className="flex flex-1 items-center justify-center">
            <p className="text-[13px] font-medium text-[#5b6472]">Loading…</p>
          </div>
        </MobileShell>
      }
    >
      <ChatThreadContent />
    </Suspense>
  );
}
