"use client";

import {
  Ban,
  Check,
  CheckCheck,
  FileText,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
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
  type TypingUserItem,
} from "@/lib/api";
import { getCached, invalidateCache, setCached } from "@/lib/client-cache";
import { ensurePushSubscribed } from "@/lib/push";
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

function formatBubbleTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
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
  const conversationRef = useRef<ChatConversationSummary | null>(null);
  const lastTypingPingRef = useRef<number>(0);
  const typingStopTimerRef = useRef<number | null>(null);
  const isCurrentlyTypingRef = useRef<boolean>(false);
  const pushPromptedRef = useRef<boolean>(false);

  // Long-press gesture tracking
  const longPressTimerRef = useRef<number | null>(null);
  const pressOriginRef = useRef<{ x: number; y: number } | null>(null);

  const [conversation, setConversation] =
    useState<ChatConversationSummary | null>(null);
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [typingUsers, setTypingUsers] = useState<TypingUserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState(prefillText);
  const [pendingAttachment, setPendingAttachment] = useState<string | null>(
    null
  );
  const [attachOpen, setAttachOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [responding, setResponding] = useState(false);
  const [actionMessage, setActionMessage] = useState<ChatMessageItem | null>(
    null
  );
  const [editingMessage, setEditingMessage] = useState<ChatMessageItem | null>(
    null
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    conversationRef.current = conversation;
  }, [conversation]);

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

  const stopTypingSignal = useCallback(() => {
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    if (isCurrentlyTypingRef.current && slug && phase6Live) {
      isCurrentlyTypingRef.current = false;
      lastTypingPingRef.current = 0;
      void chatsApi.setTyping(slug, false);
    }
  }, [slug, phase6Live]);

  const notifyTypingActivity = useCallback(
    (nextValue: string) => {
      if (!slug || !phase6Live || editingMessage) return;

      if (!nextValue.trim()) {
        stopTypingSignal();
        return;
      }

      const now = Date.now();
      if (!isCurrentlyTypingRef.current || now - lastTypingPingRef.current > 2400) {
        isCurrentlyTypingRef.current = true;
        lastTypingPingRef.current = now;
        void chatsApi.setTyping(slug, true);
      }

      if (typingStopTimerRef.current) {
        window.clearTimeout(typingStopTimerRef.current);
      }
      typingStopTimerRef.current = window.setTimeout(() => {
        stopTypingSignal();
      }, 2800);
    },
    [slug, phase6Live, editingMessage, stopTypingSignal]
  );

  // Clean up typing signal on unmount or slug switch
  useEffect(() => {
    return () => {
      stopTypingSignal();
      if (longPressTimerRef.current) {
        window.clearTimeout(longPressTimerRef.current);
      }
    };
  }, [stopTypingSignal]);

  // Silently sync push subscription if already granted
  useEffect(() => {
    if (phase6Live) {
      void ensurePushSubscribed(false);
    }
  }, [phase6Live]);

  const promptPushOnGesture = useCallback(() => {
    if (!phase6Live || pushPromptedRef.current) return;
    pushPromptedRef.current = true;
    void ensurePushSubscribed(true);
  }, [phase6Live]);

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
          let maxUpdated = 0;
          for (const m of cachedThread.messages) {
            const ms = new Date(m.updatedAt || m.createdAt).getTime();
            if (ms > maxUpdated) maxUpdated = ms;
          }
          if (maxUpdated > 0) {
            latestCursorRef.current = new Date(maxUpdated).toISOString();
          }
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
        setTypingUsers(res.typingUsers ?? []);
        latestCursorRef.current =
          res.cursor ||
          (res.messages.length > 0
            ? res.messages[res.messages.length - 1].updatedAt
            : new Date().toISOString());
        setCached(`chat:thread:${slug}`, {
          conversation: res.conversation,
          messages: res.messages,
        });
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

  // Real-Time Server-Sent Events Stream (new messages, edits, deletes, ticks, typing, presence)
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
            let hadBrandNewMessage = false;
            setMessages((prev) => {
              const prevIds = new Set(prev.map((m) => m.id));
              hadBrandNewMessage = payload.messages.some(
                (m) => !prevIds.has(m.id)
              );
              const merged = mergeUniqueMessages(prev, payload.messages);
              if (conversationRef.current) {
                setCached(`chat:thread:${slug}`, {
                  conversation: conversationRef.current,
                  messages: merged,
                });
              }
              return merged;
            });

            if (
              hadBrandNewMessage &&
              payload.messages.some((m) => !m.isMe && !m.deletedAt)
            ) {
              triggerHaptic(8);
              scrollToBottom(true);
            }
          }
        } catch {
          // Ignore malformed event
        }
      });

      es.addEventListener("meta", (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            conversation?: ChatConversationSummary;
            typingUsers?: TypingUserItem[];
          };
          if (payload.conversation) {
            setConversation(payload.conversation);
            setCached(`chat:meta:${slug}`, payload.conversation);
          }
          if (Array.isArray(payload.typingUsers)) {
            setTypingUsers(payload.typingUsers);
            if (payload.typingUsers.length > 0) {
              scrollToBottom(true);
            }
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
  }, [slug, loading, phase6Live, scrollToBottom]);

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

  const cancelLongPress = () => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    pressOriginRef.current = null;
  };

  const startLongPress = (
    e: React.PointerEvent,
    msg: ChatMessageItem
  ) => {
    if (!msg.isMe || msg.deletedAt || msg.id.startsWith("temp-")) return;
    cancelLongPress();
    pressOriginRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      triggerHaptic(14);
      setActionMessage(msg);
      pressOriginRef.current = null;
    }, 420);
  };

  const moveLongPress = (e: React.PointerEvent) => {
    if (!pressOriginRef.current) return;
    const dx = Math.abs(e.clientX - pressOriginRef.current.x);
    const dy = Math.abs(e.clientY - pressOriginRef.current.y);
    if (dx > 10 || dy > 10) {
      cancelLongPress();
    }
  };

  const handleStartEdit = (msg: ChatMessageItem) => {
    triggerHaptic(6);
    setActionMessage(null);
    setEditingMessage(msg);
    setPendingAttachment(null);
    setDraft(msg.body);
    stopTypingSignal();
    window.setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  const handleCancelEdit = () => {
    setEditingMessage(null);
    setDraft("");
  };

  const handleDeleteMessage = async (msg: ChatMessageItem) => {
    if (!slug || deletingId) return;
    triggerHaptic(12);
    setActionMessage(null);
    if (editingMessage?.id === msg.id) {
      setEditingMessage(null);
      setDraft("");
    }

    setDeletingId(msg.id);
    const snapshot = msg;
    const optimisticDeleted: ChatMessageItem = {
      ...msg,
      body: "",
      attachmentLabel: null,
      deletedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? optimisticDeleted : m))
    );

    try {
      const res = await chatsApi.deleteMessage(slug, msg.id);
      latestCursorRef.current = res.message.updatedAt;
      setMessages((prev) =>
        mergeUniqueMessages(prev, [res.message])
      );
      invalidateCache("chats:inbox");
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? snapshot : m))
      );
      showToast(
        err instanceof ApiError
          ? err.message
          : "Could not delete message right now."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    promptPushOnGesture();

    // Edit mode submission
    if (editingMessage) {
      const nextBody = draft.trim();
      if (!nextBody || sending || !slug) return;
      if (nextBody === editingMessage.body) {
        handleCancelEdit();
        return;
      }

      triggerHaptic(8);
      const targetMsg = editingMessage;
      const optimisticEdited: ChatMessageItem = {
        ...targetMsg,
        body: nextBody,
        editedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setMessages((prev) =>
        prev.map((m) => (m.id === targetMsg.id ? optimisticEdited : m))
      );
      setEditingMessage(null);
      setDraft("");
      setSending(true);

      try {
        const res = await chatsApi.editMessage(slug, targetMsg.id, nextBody);
        latestCursorRef.current = res.message.updatedAt;
        setMessages((prev) => mergeUniqueMessages(prev, [res.message]));
        invalidateCache("chats:inbox");
      } catch (err) {
        setMessages((prev) =>
          prev.map((m) => (m.id === targetMsg.id ? targetMsg : m))
        );
        setEditingMessage(targetMsg);
        setDraft(nextBody);
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not edit message right now."
        );
      } finally {
        setSending(false);
      }
      return;
    }

    const text =
      draft.trim() ||
      (pendingAttachment ? `Shared ${pendingAttachment}` : "");
    if (!text || sending || !slug) return;

    stopTypingSignal();
    triggerHaptic(8);
    const nowIso = new Date().toISOString();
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
      status: conversation?.peerUser?.isOnline ? "delivered" : "sent",
      deliveredAt: conversation?.peerUser?.isOnline ? nowIso : null,
      seenAt: null,
      editedAt: null,
      deletedAt: null,
      updatedAt: nowIso,
      createdAt: nowIso,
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
      latestCursorRef.current = res.message.updatedAt;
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

  const isPeerTyping = typingUsers.length > 0;
  const headerSubtitle = isPeerTyping
    ? conversation?.conversationType === "group"
      ? `${typingUsers[0].fullName.split(" ")[0]} is typing...`
      : "typing..."
    : conversation?.peerUser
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
              <p
                className={cn(
                  "mt-0.5 flex items-center justify-center gap-1.5 text-[11px]",
                  isPeerTyping
                    ? "font-semibold text-[#179445]"
                    : "font-medium text-[#5b6472]"
                )}
              >
                {!isPeerTyping && conversation?.peerUser?.isOnline && (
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

        {/* Scrollable Message Stream with Default Doodle Chat Background */}
        <div className="santp-chat-canvas relative flex min-h-0 flex-1 flex-col bg-[#eef2f7]">
          {/* Subtle Tiled Chat Wallpaper Layer */}
          <div
            aria-hidden="true"
            className="santp-chat-wallpaper pointer-events-none absolute inset-0 z-0 opacity-[0.065]"
            style={{
              backgroundImage: "url('/assets/chats/chat-bg-pattern.png')",
              backgroundRepeat: "repeat",
              backgroundSize: "340px 340px",
              filter: "brightness(0)",
            }}
          />

          <div className="native-scroll relative z-10 min-h-0 flex-1 px-5 pb-6 pt-5">
            {loading ? (
              <div className="space-y-4">
                <div className="h-11 w-44 animate-pulse rounded-[20px] bg-white/80" />
                <div className="ml-auto h-11 w-48 animate-pulse rounded-[20px] bg-[#0a47c2]/20" />
              </div>
            ) : groupedMessages.length === 0 ? (
              <div className="flex min-h-[55vh] flex-col items-center justify-center text-center">
                <div
                  className="flex size-16 items-center justify-center rounded-full text-[18px] font-extrabold text-white shadow-sm"
                  style={{
                    backgroundColor: conversation?.avatarColor ?? "#0a47c2",
                  }}
                >
                  {conversation?.avatarInitials ?? "CH"}
                </div>
                <p className="mt-4 text-[16px] font-extrabold text-[#071a52]">
                  {conversation?.title ?? "Chat"}
                </p>
              </div>
            ) : (
              <div className="space-y-5">
                {groupedMessages.map((group) => (
                  <div key={group.day} className="space-y-2.5">
                    <div className="flex justify-center">
                      <span className="rounded-full bg-white/85 px-3 py-1 text-[11px] font-bold text-[#5b6472] shadow-[0_1px_2px_rgba(7,26,82,0.06)] backdrop-blur-xs">
                        {group.day}
                      </span>
                    </div>

                    {group.items.map((msg) => {
                      const showSender =
                        !msg.isMe && conversation?.conversationType === "group";
                      const isDeleted = Boolean(msg.deletedAt);
                      const isSelected = actionMessage?.id === msg.id;
                      const canManage =
                        msg.isMe && !isDeleted && !msg.id.startsWith("temp-");

                      return (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.15, ease: STANDARD_EASE }}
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
                            onPointerDown={(e) => startLongPress(e, msg)}
                            onPointerMove={moveLongPress}
                            onPointerUp={cancelLongPress}
                            onPointerCancel={cancelLongPress}
                            onPointerLeave={cancelLongPress}
                            onContextMenu={(e) => {
                              if (!canManage) return;
                              e.preventDefault();
                              triggerHaptic(12);
                              setActionMessage(msg);
                            }}
                            className={cn(
                              "max-w-[82%] select-none px-3.5 pb-2 pt-2.5 text-[13.5px] leading-[1.42] transition-transform",
                              msg.isMe
                                ? "rounded-[18px] rounded-br-[5px] bg-[#0a47c2] text-white shadow-[0_1px_2px_rgba(10,71,194,0.22)]"
                                : "rounded-[18px] rounded-bl-[5px] bg-white text-[#111111] shadow-[0_1px_2px_rgba(7,26,82,0.08)]",
                              isSelected && "scale-[0.98] ring-2 ring-[#ff7a00]"
                            )}
                          >
                            {isDeleted ? (
                              <p
                                className={cn(
                                  "flex items-center gap-1.5 text-[12.5px] italic",
                                  msg.isMe ? "text-white/75" : "text-[#5b6472]"
                                )}
                              >
                                <Ban className="size-3.5 shrink-0" />
                                <span>This message was deleted</span>
                              </p>
                            ) : (
                              <>
                                {msg.attachmentLabel && (
                                  <div
                                    className={cn(
                                      "mb-2 flex items-center gap-2 rounded-[12px] px-2.5 py-1.5 text-[11px] font-bold",
                                      msg.isMe
                                        ? "bg-white/15 text-white"
                                        : "bg-[#f4f6fb] text-[#071a52]"
                                    )}
                                  >
                                    <FileText className="size-3.5 shrink-0" />
                                    <span className="truncate">
                                      {msg.attachmentLabel}
                                    </span>
                                  </div>
                                )}
                                <p className="whitespace-pre-wrap break-words font-medium">
                                  {msg.body}
                                </p>
                              </>
                            )}

                            {/* Bubble Meta Footer: Edited · Timestamp · WhatsApp Ticks */}
                            <div
                              className={cn(
                                "mt-1 flex items-center justify-end gap-1 text-[10px] leading-none",
                                msg.isMe ? "text-white/75" : "text-[#7a8494]"
                              )}
                            >
                              {!isDeleted && msg.editedAt && (
                                <span className="italic opacity-90">
                                  edited
                                </span>
                              )}
                              <span>{formatBubbleTime(msg.createdAt)}</span>
                              {msg.isMe && !isDeleted && (
                                <span
                                  aria-label={msg.status}
                                  className="inline-flex items-center"
                                >
                                  {msg.status === "seen" ? (
                                    <CheckCheck className="size-[14px] text-[#53d2ff] stroke-[2.4]" />
                                  ) : msg.status === "delivered" ? (
                                    <CheckCheck className="size-[14px] text-white/80 stroke-[2.2]" />
                                  ) : (
                                    <Check className="size-[13px] text-white/75 stroke-[2.2]" />
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                ))}

                {/* WhatsApp-Style Live Typing Indicator Bubble */}
                <AnimatePresence>
                  {isPeerTyping && (
                    <motion.div
                      key="typing-indicator"
                      initial={{ opacity: 0, y: 8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: 6, scale: 0.96 }}
                      transition={{ duration: 0.18, ease: STANDARD_EASE }}
                      className="flex items-start"
                    >
                      <div className="inline-flex items-center gap-1.5 rounded-[18px] rounded-bl-[5px] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(7,26,82,0.08)]">
                        {[0, 1, 2].map((dot) => (
                          <motion.span
                            key={dot}
                            animate={{
                              y: [0, -4, 0],
                              opacity: [0.4, 1, 0.4],
                            }}
                            transition={{
                              duration: 0.85,
                              repeat: Infinity,
                              delay: dot * 0.16,
                              ease: "easeInOut",
                            }}
                            className="size-[7px] rounded-full bg-[#5b6472]"
                          />
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>
        </div>

        {/* Fixed Bottom Message Composer or Accept/Reject Controls */}
        {conversation?.isIncomingRequest ? (
          <div className="native-chrome pwa-safe-bottom z-30 flex shrink-0 items-center justify-center gap-5 border-t border-[#e6e9f0] bg-white/95 px-6 pt-3.5 backdrop-blur-md">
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
            className="native-chrome pwa-safe-bottom z-30 shrink-0 border-t border-[#e6e9f0] bg-white/95 px-6 pt-3 backdrop-blur-md"
          >
            {editingMessage && (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-[12px] border-l-[3px] border-[#0a47c2] bg-[#eaf0fd] px-3 py-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-extrabold text-[#0a47c2]">
                    Edit message
                  </p>
                  <p className="truncate text-[11px] text-[#5b6472]">
                    {editingMessage.body}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Cancel edit"
                  onClick={handleCancelEdit}
                  className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-white text-[#5b6472]"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}

            {!editingMessage && pendingAttachment && (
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
              {!editingMessage && (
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
              )}

              <input
                ref={inputRef}
                type="text"
                value={draft}
                onFocus={promptPushOnGesture}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft(val);
                  notifyTypingActivity(val);
                }}
                onBlur={stopTypingSignal}
                placeholder="Message"
                className="h-[52px] min-w-0 flex-1 rounded-[26px] bg-[#f4f6fb] px-4.5 text-[13px] text-[#111111] outline-none placeholder:text-[#5b6472] focus:ring-2 focus:ring-[#0a47c2]/20"
              />

              <button
                type="submit"
                disabled={(!draft.trim() && !pendingAttachment) || sending}
                aria-label={editingMessage ? "Save edit" : "Send message"}
                className="native-press flex size-[52px] shrink-0 cursor-pointer items-center justify-center rounded-[26px] bg-[#0a47c2] text-white disabled:opacity-50"
              >
                {editingMessage ? (
                  <Check className="size-5 stroke-[2.8]" />
                ) : (
                  <Image
                    src="/assets/news/icon-send.svg"
                    alt=""
                    width={24}
                    height={24}
                    unoptimized
                    className="size-[24px]"
                  />
                )}
              </button>
            </div>
          </form>
        )}

        {/* Long-Press Message Action Menu (Edit / Delete) */}
        <AnimatePresence>
          {actionMessage && (
            <motion.div
              key="msg-action-sheet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActionMessage(null)}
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

                <div className="rounded-[14px] bg-[#f4f6fb] px-3.5 py-2.5">
                  <p className="line-clamp-2 text-[12.5px] font-medium text-[#111111]">
                    {actionMessage.body}
                  </p>
                  <p className="mt-1 text-[10px] text-[#5b6472]">
                    {formatBubbleTime(actionMessage.createdAt)}
                  </p>
                </div>

                <div className="mt-3.5 space-y-2">
                  <button
                    type="button"
                    onClick={() => handleStartEdit(actionMessage)}
                    className="native-press flex h-[48px] w-full cursor-pointer items-center gap-3 rounded-[14px] bg-[#f4f6fb] px-4 text-[14px] font-bold text-[#071a52]"
                  >
                    <Pencil className="size-4 text-[#0a47c2]" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleDeleteMessage(actionMessage)}
                    className="native-press flex h-[48px] w-full cursor-pointer items-center gap-3 rounded-[14px] bg-[#fef2f2] px-4 text-[14px] font-bold text-[#d92d20]"
                  >
                    <Trash2 className="size-4 text-[#d92d20]" />
                    <span>Delete</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setActionMessage(null)}
                  className="native-press mt-3 flex h-[46px] w-full cursor-pointer items-center justify-center rounded-[14px] bg-[#eaf0fd] text-[14px] font-bold text-[#0a47c2]"
                >
                  Cancel
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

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
