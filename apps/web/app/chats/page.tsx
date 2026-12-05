"use client";

import { MessageCircle, X } from "lucide-react";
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
  const [people, setPeople] = useState<ChatPersonItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [openingUserId, setOpeningUserId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2600);
  }, []);

  const loadChats = useCallback(async (isPull = false) => {
    try {
      const res = await chatsApi.list();
      setAuthenticated(res.authenticated);
      setConversations(res.conversations);
      setPeople(res.people);
      if (res.authenticated) {
        setCached("chats:inbox", {
          conversations: res.conversations,
          people: res.people,
        });
      }
      if (isPull) triggerHaptic(6);
    } catch {
      if (isPull) showToast("Could not refresh chats right now.");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  // Initial instant cache hydration + live fetch
  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<{
        conversations: ChatConversationSummary[];
        people: ChatPersonItem[];
      }>("chats:inbox");
      if (active && cached) {
        setConversations(cached.conversations);
        setPeople(cached.people);
        setLoading(false);
      }
      if (active) await loadChats(false);
    })();
    return () => {
      active = false;
    };
  }, [loadChats]);

  // Real-Time Inbox SSE Stream (Phase 6)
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
            people: ChatPersonItem[];
          };
          setConversations(payload.conversations);
          setPeople(payload.people);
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

  const handleOpenDm = async (person: ChatPersonItem) => {
    if (openingUserId) return;
    triggerHaptic(8);
    setOpeningUserId(person.id);
    try {
      const res = await chatsApi.openDirectChat(person.id);
      setCached(`chat:meta:${res.conversation.slug}`, res.conversation);
      router.push(`/chats/${res.conversation.slug}`);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : `Could not open chat with ${person.fullName}.`
      );
    } finally {
      setOpeningUserId(null);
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

  const filteredPeople = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return people;
    return people.filter(
      (p) =>
        p.fullName.toLowerCase().includes(q) ||
        (p.department ?? "").toLowerCase().includes(q)
    );
  }, [people, search]);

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
                Sign in to start chatting
              </h2>
              <p className="mt-2 text-[13px] text-[#5b6472]">
                Message classmates, tutors, and study groups in real time once
                you&rsquo;re signed in.
              </p>
              <Link
                href="/login"
                className="native-press mt-6 inline-flex h-[50px] items-center justify-center rounded-[16px] bg-[#0a47c2] px-8 text-[14px] font-bold text-white"
              >
                Log in
              </Link>
            </FadeUp>
          ) : (
            <>
              {/* Search Input */}
              <div className="px-6 pt-4">
                <div className="flex h-[50px] items-center rounded-[16px] bg-[#f4f6fb] px-4 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0a47c2]/20">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search chats or people (e.g. Lotanna)"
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

              {/* Active Now / Registered Members Strip */}
              {people.length > 0 && (
                <section className="mt-6">
                  <div className="flex items-center justify-between px-6">
                    <p className="text-[13px] font-bold text-[#5b6472]">
                      {search.trim() ? "People on SANTP" : "Active now"}
                    </p>
                    <span className="text-[11px] font-semibold text-[#0a47c2]">
                      Tap to chat
                    </span>
                  </div>

                  {filteredPeople.length === 0 ? (
                    <p className="mt-2 px-6 text-[12px] text-[#5b6472]">
                      No members matched &ldquo;{search.trim()}&rdquo;.
                    </p>
                  ) : (
                    <div className="mt-3 flex items-start gap-4 overflow-x-auto px-6 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {filteredPeople.map((person) => {
                        const isBusy = openingUserId === person.id;
                        const firstName =
                          person.fullName.trim().split(/\s+/)[0] ||
                          person.fullName;
                        return (
                          <button
                            key={person.id}
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleOpenDm(person)}
                            className="native-press flex w-[64px] shrink-0 cursor-pointer flex-col items-center disabled:opacity-60"
                          >
                            <div
                              className={cn(
                                "relative flex size-[56px] items-center justify-center rounded-full p-[2.5px]",
                                person.isOnline
                                  ? "ring-2 ring-[#ff7a00]"
                                  : "ring-2 ring-[#dce4f0]"
                              )}
                            >
                              <div
                                className="flex size-full items-center justify-center rounded-full text-[13px] font-extrabold text-white"
                                style={{
                                  backgroundColor:
                                    person.role === "admin"
                                      ? "#2e9e2e"
                                      : avatarColorForId(person.id),
                                }}
                              >
                                {isBusy ? "…" : person.initials}
                              </div>
                              {person.isOnline && (
                                <span className="absolute bottom-0.5 right-0.5 size-3 rounded-full bg-[#22a052] ring-2 ring-white" />
                              )}
                            </div>
                            <span className="mt-1.5 w-full truncate text-center text-[11px] font-bold text-[#111111]">
                              {firstName}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {/* Search Direct People Rows when actively searching */}
              {search.trim().length > 0 && filteredPeople.length > 0 && (
                <section className="mt-5 px-6">
                  <p className="text-[12px] font-bold text-[#5b6472]">
                    Start a direct chat
                  </p>
                  <div className="mt-2.5 space-y-2">
                    {filteredPeople.map((person) => (
                      <button
                        key={`search-${person.id}`}
                        type="button"
                        disabled={openingUserId === person.id}
                        onClick={() => void handleOpenDm(person)}
                        className="native-press flex w-full cursor-pointer items-center justify-between rounded-[16px] border border-[#e6e9f0] bg-white px-3.5 py-3 text-left"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className="flex size-[42px] shrink-0 items-center justify-center rounded-full text-[12px] font-extrabold text-white"
                            style={{
                              backgroundColor: avatarColorForId(person.id),
                            }}
                          >
                            {person.initials}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-bold text-[#111111]">
                              {person.fullName}
                            </p>
                            <p className="truncate text-[11px] text-[#5b6472]">
                              {person.department ?? "SANTP Member"}
                              {person.isOnline ? " · Online" : ""}
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#eaf0fd] px-3 py-1.5 text-[11px] font-bold text-[#0a47c2]">
                          {openingUserId === person.id ? "Opening…" : "Chat"}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {/* Chat Conversation List */}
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
                    <p className="text-[15px] font-extrabold text-[#071a52]">
                      {search.trim()
                        ? "No matching conversations"
                        : "No chats yet"}
                    </p>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-[#5b6472]">
                      {people.length > 0
                        ? "Tap any member above (or search by name) to start a real-time chat."
                        : "Once more members join SANTP, you can message them right here."}
                    </p>
                  </div>
                ) : (
                  <FadeUp className="mt-1">
                    {filteredConversations.map((conv) => (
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
                        <div className="relative shrink-0">
                          {conv.avatarUrl ? (
                            <div className="relative size-[52px] overflow-hidden rounded-full bg-[#f4f6fb]">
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
                              className="flex size-[52px] items-center justify-center rounded-full text-[13px] font-extrabold text-white"
                              style={{ backgroundColor: conv.avatarColor }}
                            >
                              {conv.avatarInitials}
                            </div>
                          )}
                          {conv.peerUser?.isOnline && (
                            <span className="absolute bottom-0 right-0 size-3.5 rounded-full bg-[#22a052] ring-2 ring-white" />
                          )}
                        </div>

                        <div className="flex h-full min-w-0 flex-1 items-center justify-between gap-3 border-b border-[#e6e9f0]">
                          <div className="min-w-0">
                            <p className="truncate text-[14px] font-bold text-[#111111]">
                              {conv.title}
                            </p>
                            <p
                              className={cn(
                                "mt-1 truncate text-[12px]",
                                conv.unreadCount > 0
                                  ? "font-semibold text-[#111111]"
                                  : "font-normal text-[#5b6472]"
                              )}
                            >
                              {conv.lastMessagePreview}
                            </p>
                          </div>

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
                        </div>
                      </Link>
                    ))}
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
