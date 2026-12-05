"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  FadeUp,
  StaggerItem,
  StaggerList,
} from "@/components/motion/primitives";
import { PageTopBar } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  authApi,
  type NotificationItem,
  notificationsApi,
  type NotificationType,
} from "@/lib/api";
import { cn } from "@/lib/utils";

const NOTIFICATION_STYLE: Record<
  NotificationType,
  { bg: string; icon: string }
> = {
  approval: { bg: "bg-[#2e9e2e]", icon: "/assets/notifications/check.svg" },
  news: { bg: "bg-[#0a47c2]", icon: "/assets/notifications/news.svg" },
  chat: { bg: "bg-[#ff7a00]", icon: "/assets/notifications/chat.svg" },
  training: { bg: "bg-[#071a52]", icon: "/assets/notifications/book.svg" },
  social: { bg: "bg-[#7a54c7]", icon: "/assets/notifications/heart.svg" },
  system: { bg: "bg-[#071a52]", icon: "/assets/notifications/news.svg" },
};

export default function NotificationsPage() {
  const router = useRouter();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [authenticated, setAuthenticated] = useState(true);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        const [meRes, notifRes] = await Promise.all([
          authApi.getMe(),
          notificationsApi.list(),
        ]);
        if (!active) return;
        setAuthenticated(meRes.authenticated);
        setItems(notifRes.notifications);
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();
    return () => {
      active = false;
    };
  }, []);

  const unreadItems = items.filter((n) => !n.isRead);
  const readItems = items.filter((n) => n.isRead);

  const handleOpenNotification = async (item: NotificationItem) => {
    if (!item.isRead) {
      setItems((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, isRead: true } : n))
      );
      void notificationsApi.markRead(item.id).catch(() => {});
    }

    if (item.targetHref) {
      router.push(item.targetHref);
    }
  };

  const handleMarkAllRead = async () => {
    if (unreadItems.length === 0 || markingAll) return;
    setMarkingAll(true);
    try {
      await notificationsApi.markAllRead();
      setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } finally {
      setMarkingAll(false);
    }
  };

  const renderCard = (item: NotificationItem, isNew: boolean) => {
    const style = NOTIFICATION_STYLE[item.type] ?? NOTIFICATION_STYLE.system;
    return (
      <StaggerItem key={item.id}>
        <button
          type="button"
          onClick={() => void handleOpenNotification(item)}
          className={cn(
            "flex min-h-[80px] w-full cursor-pointer items-center justify-between gap-3 rounded-[20px] px-4 py-3.5 text-left transition-transform active:scale-[0.99]",
            isNew
              ? "bg-[#f4f6fb]"
              : "border border-[#e6e9f0] bg-white"
          )}
        >
          <div className="flex min-w-0 items-center gap-3.5">
            <div
              className={cn(
                "flex size-[44px] shrink-0 items-center justify-center rounded-full",
                style.bg
              )}
            >
              <Image
                src={style.icon}
                alt=""
                width={22}
                height={22}
                unoptimized
                className="size-[22px]"
              />
            </div>

            <div className="min-w-0">
              <p className="truncate text-[13px] font-bold text-[#111111]">
                {item.title}
              </p>
              <p className="mt-1 line-clamp-2 text-[11px] font-normal text-[#5b6472]">
                {item.body}
              </p>
            </div>
          </div>

          {isNew && (
            <span className="size-[8px] shrink-0 rounded-full bg-[#ff7a00]" />
          )}
        </button>
      </StaggerItem>
    );
  };

  return (
    <PhaseGate minPhase={2} title="Notifications Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom enableSwipeBack swipeBackHref="/home">
        <PageTopBar
          title="Notifications"
          backHref="/home"
          showHome={false}
          bordered
          rightSlot={
            unreadItems.length > 0 ? (
              <button
                type="button"
                disabled={markingAll}
                onClick={() => void handleMarkAllRead()}
                className="native-press cursor-pointer whitespace-nowrap px-1 text-[12px] font-bold text-[#0a47c2]"
              >
                Read all
              </button>
            ) : (
              <div className="size-[44px]" aria-hidden="true" />
            )
          }
        />

        <div className="native-scroll pwa-safe-bottom min-h-0 flex-1 px-6 pb-8 pt-5">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-[80px] animate-pulse rounded-[20px] bg-[#f4f6fb]"
                />
              ))}
            </div>
          ) : !authenticated ? (
            <FadeUp className="flex min-h-[60vh] flex-col items-center justify-center text-center">
              <p className="text-[17px] font-extrabold text-[#071a52]">
                Sign in to view notifications
              </p>
              <p className="mt-2 max-w-[260px] text-[13px] text-[#5b6472]">
                We&rsquo;ll alert you here when your membership is confirmed or
                new trainings open.
              </p>
              <Link
                href="/login"
                className="native-press mt-6 inline-flex h-[48px] items-center justify-center rounded-[14px] bg-[#0a47c2] px-6 text-[14px] font-bold text-white"
              >
                Log in
              </Link>
            </FadeUp>
          ) : items.length === 0 ? (
            <FadeUp className="flex min-h-[60vh] flex-col items-center justify-center text-center">
              <p className="text-[17px] font-extrabold text-[#071a52]">
                You&rsquo;re all caught up
              </p>
              <p className="mt-2 max-w-[260px] text-[13px] text-[#5b6472]">
                No notifications yet. Updates on your account, trainings, and
                news will appear here.
              </p>
            </FadeUp>
          ) : (
            <div className="space-y-7">
              {unreadItems.length > 0 && (
                <section>
                  <p className="text-[13px] font-extrabold text-[#5b6472]">
                    New
                  </p>
                  <StaggerList className="mt-3 space-y-3">
                    {unreadItems.map((item) => renderCard(item, true))}
                  </StaggerList>
                </section>
              )}

              {readItems.length > 0 && (
                <section>
                  <p className="text-[13px] font-extrabold text-[#5b6472]">
                    Earlier
                  </p>
                  <StaggerList className="mt-3 space-y-3">
                    {readItems.map((item) => renderCard(item, false))}
                  </StaggerList>
                </section>
              )}
            </div>
          )}
        </div>
      </MobileShell>
    </PhaseGate>
  );
}
