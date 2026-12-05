"use client";

import { X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { type ChatConversationSummary, chatsApi } from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const ACTIVE_NOW = [
  { name: "Kelechi", slug: "kelechi", avatar: "/assets/learn/avatar-3.png" },
  { name: "Ada", slug: "tutor-ada", avatar: "/assets/learn/tutor-ada.png" },
  {
    name: "Mmesoma",
    slug: "mmesoma",
    avatar: "/assets/learn/avatar-mmesoma.png",
  },
  { name: "Ifeanyi", slug: "ifeanyi", avatar: "/assets/learn/avatar-1.png" },
  { name: "Admin", slug: "santp-admin", initials: "SA", color: "#2e9e2e" },
] as const;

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

export default function ChatsListPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<ChatConversationSummary[]>(
    []
  );
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const loadChats = useCallback(async (isPull = false) => {
    try {
      const res = await chatsApi.list();
      setConversations(res.conversations);
      setCached("chats:list", res.conversations);
      if (isPull) triggerHaptic(6);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<ChatConversationSummary[]>("chats:list");
      if (active && cached) {
        setConversations(cached);
        setLoading(false);
      }
      if (active) await loadChats(false);
    })();
    return () => {
      active = false;
    };
  }, [loadChats]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.lastMessagePreview.toLowerCase().includes(q)
    );
  }, [conversations, search]);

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
          {/* Search Input */}
          <div className="px-6 pt-4">
            <div className="flex h-[50px] items-center rounded-[16px] bg-[#f4f6fb] px-4 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0a47c2]/20">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search chats"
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

          {/* Active Now Strip */}
          <section className="mt-6">
            <p className="px-6 text-[13px] font-bold text-[#5b6472]">
              Active now
            </p>
            <div className="mt-3 flex items-start gap-4 overflow-x-auto px-6 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {ACTIVE_NOW.map((person) => (
                <Link
                  key={person.slug}
                  href={`/chats/${person.slug}`}
                  prefetch
                  onPointerDown={() => router.prefetch(`/chats/${person.slug}`)}
                  onClick={() => triggerHaptic(6)}
                  className="native-press flex w-[60px] shrink-0 flex-col items-center"
                >
                  <div className="flex size-[56px] items-center justify-center rounded-full p-[2.5px] ring-2 ring-[#ff7a00]">
                    {"avatar" in person ? (
                      <div className="relative size-full overflow-hidden rounded-full bg-[#f4f6fb]">
                        <Image
                          src={person.avatar}
                          alt={person.name}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                    ) : (
                      <div
                        className="flex size-full items-center justify-center rounded-full text-[12px] font-bold text-white"
                        style={{ backgroundColor: person.color }}
                      >
                        {person.initials}
                      </div>
                    )}
                  </div>
                  <span className="mt-1.5 w-full truncate text-center text-[11px] font-bold text-[#111111]">
                    {person.name}
                  </span>
                </Link>
              ))}
            </div>
          </section>

          {/* Chat List */}
          <section className="mt-5">
            <p className="px-6 text-[13px] font-bold text-[#5b6472]">Chat</p>

            {loading ? (
              <div className="mt-3 space-y-3 px-6">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-[74px] animate-pulse rounded-[18px] bg-[#f4f6fb]"
                  />
                ))}
              </div>
            ) : filtered.length === 0 ? (
              <div className="mx-6 mt-4 rounded-[18px] bg-[#f4f6fb] px-5 py-10 text-center">
                <p className="text-[14px] font-bold text-[#071a52]">
                  No chats found
                </p>
                <p className="mt-1 text-[12px] text-[#5b6472]">
                  Try another search term or tap someone in Active now.
                </p>
              </div>
            ) : (
              <FadeUp className="mt-1">
                {filtered.map((conv) => (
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

                    {/* Body + Divider */}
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
                            {conv.unreadCount > 9 ? "9+" : conv.unreadCount}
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
        </PullToRefresh>
      </MobileShell>
    </PhaseGate>
  );
}
