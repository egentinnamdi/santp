"use client";

import { Check, MessageCircle, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate, usePhase } from "@/components/providers/phase-provider";
import {
  ApiError,
  type ChatConversationSummary,
  type ChatPersonItem,
  chatsApi,
} from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

function formatChatTime(iso: string): string {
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

  if (diffDays === 0) {
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  }
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) {
    return date.toLocaleDateString("en-US", { weekday: "short" });
  }
  return date.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

function avatarColorForId(id: string): string {
  const palette = ["#0a47c2", "#071a52", "#2e9e2e", "#7a54c7", "#ff7a00"];
  let sum = 0;
  for (let i = 0; i < id.length; i++) sum += id.charCodeAt(i);
  return palette[sum % palette.length];
}

export default function ChatsListPage() {
  const router = useRouter();
  const { isPhaseEnabled } = usePhase();
  const phase6Live = isPhaseEnabled(6);

  const [authenticated, setAuthenticated] = useState(true);
  const [conversations, setConversations] = useState<ChatConversationSummary[]>(
    []
  );
  const [activeNow, setActiveNow] = useState<ChatPersonItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [respondingSlug, setRespondingSlug] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2600);
  }, []);

  const loadChats = useCallback(
    async (isPull = false) => {
      try {
        const res = await chatsApi.list();
        setAuthenticated(res.authenticated);
        setConversations(res.conversations);
        setActiveNow(res.activeNow);
        if (res.authenticated) {
          setCached("chats:inbox", {
            conversations: res.conversations,
            activeNow: res.activeNow,
          });
        }
        if (isPull) triggerHaptic(6);
      } catch {
        if (isPull) showToast("Could not refresh chats right now.");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  // Instant 0ms cache render + background live sync
  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<{
        conversations: ChatConversationSummary[];
        activeNow: ChatPersonItem[];
      }>("chats:inbox");
      if (active && cached) {
        setConversations(cached.conversations);
        setActiveNow(cached.activeNow ?? []);
        setLoading(false);
      }
      if (active) await loadChats(false);
    })();
    return () => {
      active = false;
    };
  }, [loadChats]);

  // Real-Time Inbox & Active-Now SSE Stream (Phase 6)
  useEffect(() => {
    if (!authenticated || !phase6Live) return;

    let es: EventSource | null = null;
    let reconnectTimer: number | null = null;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      es = new EventSource(chatsApi.getInboxStreamUrl(), {
        withCredentials: true,
      });

      es.addEventListener("inbox", (event) => {
        try {
          const payload = JSON.parse((event as MessageEvent).data) as {
            conversations: ChatConversationSummary[];
            activeNow: ChatPersonItem[];
          };
          setConversations(payload.conversations);
          setActiveNow(payload.activeNow);
          setCached("chats:inbox", payload);
        } catch {
          // Ignore malformed SSE frame
        }
      });

      es.addEventListener("reconnect", () => {
        es?.close();
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 350);
        }
      });

      es.onerror = () => {
        es?.close();
        if (!disposed) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();

    return () => {
      disposed = true;
      es?.close();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
    };
  }, [authenticated, phase6Live]);

  const handleRequestAction = async (
    e: React.MouseEvent,
    conv: ChatConversationSummary,
    action: "accept" | "reject"
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (respondingSlug) return;

    triggerHaptic(10);
    setRespondingSlug(conv.slug);
    try {
      await chatsApi.respondToRequest(conv.slug, action);
      if (action === "accept") {
        setConversations((prev) =>
          prev.map((c) =>
            c.slug === conv.slug
              ? { ...c, dmStatus: "accepted", isIncomingRequest: false }
              : c
          )
        );
        showToast(`${conv.title} added to your chat list.`);
      } else {
        setConversations((prev) => prev.filter((c) => c.slug !== conv.slug));
        showToast(`Declined chat from ${conv.title}.`);
      }
      await loadChats(false);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Could not update request."
      );
    } finally {
      setRespondingSlug(null);
    }
  };

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
    );
  }, [conversations, search]);

  const filteredActiveNow = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeNow;
    return activeNow.filter((p) => p.fullName.toLowerCase().includes(q));
  }, [activeNow, search]);

  return (
    <PhaseGate minPhase={5} title="Chats Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/news"
      >
        <PageTopBar title="Chats" backHref="/news" showHome={false} bordered />

        <PullToRefresh
          onRefresh={() => loadChats(true)}
          scrollKey="chats"
          className="pwa-safe-bottom pb-8"
        >
          {!loading && !authenticated ? (
            <FadeUp className="flex min-h-[65vh] flex-col items-center justify-center px-8 text-center">
              <div className="flex size-14 items-center justify-center rounded-full bg-[#eaf0fd] text-[#0a47c2]">
                <MessageCircle className="size-7" />
              </div>
              <h2 className="mt-4 text-[18px] font-extrabold text-[#071a52]">
                Sign in to view chats
              </h2>
              <Link
                href="/login"
                className="native-press mt-6 inline-flex h-[50px] items-center justify-center rounded-[16px] bg-[#0a47c2] px-8 text-[14px] font-bold text-white"
              >
                Log in
              </Link>
            </FadeUp>
          ) : (
            <>
              {/* Search Input (exact placeholder requested) */}
              <div className="px-6 pt-4">
                <div className="flex h-[50px] items-center rounded-[16px] bg-[#f4f6fb] px-4 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0a47c2]/20">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search chats or people"
                    className="h-full w-full bg-transparent text-[13px] text-[#111111] outline-none placeholder:text-[#5b6472]"
                  />
                  {search && (
                    <button
                      type="button"
                      aria-label="Clear search"
                      onClick={() => setSearch("")}
                      className="ml-2 flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#e6e9f0] text-[#5b6472]"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Active Now — strictly accepted chat contacts currently active in the app */}
              {filteredActiveNow.length > 0 && (
                <section className="mt-6">
                  <p className="px-6 text-[13px] font-bold text-[#5b6472]">
                    Active now
                  </p>
                  <div className="mt-3 flex items-start gap-4 overflow-x-auto px-6 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {filteredActiveNow.map((person) => {
                      const firstName =
                        person.fullName.trim().split(/\s+/)[0] ||
                        person.fullName;
                      const href = person.conversationSlug
                        ? `/chats/${person.conversationSlug}`
                        : "/chats";
                      return (
                        <Link
                          key={person.id}
                          href={href}
                          prefetch
                          onPointerDown={() => router.prefetch(href)}
                          onClick={() => triggerHaptic(6)}
                          className="native-press flex w-[60px] shrink-0 flex-col items-center"
                        >
                          <div className="relative flex size-[56px] items-center justify-center rounded-full p-[2.5px] ring-2 ring-[#ff7a00]">
                            <div
                              className="flex size-full items-center justify-center rounded-full text-[13px] font-extrabold text-white"
                              style={{
                                backgroundColor:
                                  person.role === "admin"
                                    ? "#2e9e2e"
                                    : avatarColorForId(person.id),
                              }}
                            >
                              {person.initials}
                            </div>
                          </div>
                          <span className="mt-1.5 w-full truncate text-center text-[11px] font-bold text-[#111111]">
                            {firstName}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Chat List */}
              <section className="mt-5">
                <p className="px-6 text-[13px] font-bold text-[#5b6472]">
                  Chat
                </p>

                {loading ? (
                  <div className="mt-3 space-y-3 px-6">
                    {[0, 1, 2].map((i) => (
                      <div
                        key={i}
                        className="h-[74px] animate-pulse rounded-[18px] bg-[#f4f6fb]"
                      />
                    ))}
                  </div>
                ) : filteredConversations.length === 0 ? (
                  <div className="mx-6 mt-4 rounded-[20px] bg-[#f4f6fb] px-5 py-10 text-center">
                    <p className="text-[14px] font-bold text-[#071a52]">
                      No chats yet
                    </p>
                  </div>
                ) : (
                  <FadeUp className="mt-1">
                    {filteredConversations.map((conv) => {
                      const isBusy = respondingSlug === conv.slug;
                      return (
                        <Link
                          key={conv.id}
                          href={`/chats/${conv.slug}`}
                          prefetch
                          onPointerDown={() => {
                            router.prefetch(`/chats/${conv.slug}`);
                            setCached(`chat:meta:${conv.slug}`, conv);
                          }}
                          onClick={() => triggerHaptic(6)}
                          className="native-press flex h-[84px] w-full items-center gap-3.5 px-6 hover:bg-[#f9fafd]"
                        >
                          {/* Avatar */}
                          {conv.avatarUrl ? (
                            <div className="relative size-[52px] shrink-0 overflow-hidden rounded-full bg-[#f4f6fb]">
                              <Image
                                src={conv.avatarUrl}
                                alt={conv.title}
                                fill
                                unoptimized
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div
                              className="flex size-[52px] shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold text-white"
                              style={{ backgroundColor: conv.avatarColor }}
                            >
                              {conv.avatarInitials}
                            </div>
                          )}

                          {/* Content + Right Actions */}
                          <div className="flex h-full min-w-0 flex-1 items-center justify-between gap-3 border-b border-[#e6e9f0]">
                            <div className="min-w-0">
                              <p className="truncate text-[14px] font-bold text-[#111111]">
                                {conv.title}
                              </p>
                              <p
                                className={cn(
                                  "mt-1 truncate text-[12px]",
                                  conv.unreadCount > 0 || conv.isIncomingRequest
                                    ? "font-semibold text-[#111111]"
                                    : "font-normal text-[#5b6472]"
                                )}
                              >
                                {conv.lastMessagePreview}
                              </p>
                            </div>

                            {conv.isIncomingRequest ? (
                              <div className="flex shrink-0 items-center gap-2">
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  aria-label={`Accept chat from ${conv.title}`}
                                  onClick={(e) =>
                                    void handleRequestAction(e, conv, "accept")
                                  }
                                  className="native-press flex size-[36px] cursor-pointer items-center justify-center rounded-full bg-[#2e9e2e] text-white shadow-sm disabled:opacity-50"
                                >
                                  <Check className="size-4 stroke-[2.8]" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  aria-label={`Reject chat from ${conv.title}`}
                                  onClick={(e) =>
                                    void handleRequestAction(e, conv, "reject")
                                  }
                                  className="native-press flex size-[36px] cursor-pointer items-center justify-center rounded-full bg-[#d92d20] text-white shadow-sm disabled:opacity-50"
                                >
                                  <X className="size-4 stroke-[2.8]" />
                                </button>
                              </div>
                            ) : (
                              <div className="flex shrink-0 flex-col items-end gap-1.5">
                                <span className="text-[11px] font-medium text-[#5b6472]">
                                  {formatChatTime(conv.lastMessageAt)}
                                </span>
                                {conv.unreadCount > 0 ? (
                                  <span className="flex size-[20px] items-center justify-center rounded-full bg-[#ff7a00] text-[11px] font-extrabold text-white">
                                    {conv.unreadCount > 9
                                      ? "9+"
                                      : conv.unreadCount}
                                  </span>
                                ) : (
                                  <span className="h-[20px]" aria-hidden="true" />
                                )}
                              </div>
                            )}
                          </div>
                        </Link>
                      );
                    })}
                  </FadeUp>
                )}
              </section>
            </>
          )}
        </PullToRefresh>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="chats-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-8 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}
