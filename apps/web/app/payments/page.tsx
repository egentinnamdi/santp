"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { BottomTabBar } from "@/components/navigation/bottom-tab-bar";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  formatNaira,
  formatPaymentDate,
  type PaymentCategory,
  type PaymentItemRecord,
  paymentsApi,
  type PaymentTransactionRecord,
} from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const PAY_CATEGORIES: Array<{
  slug: string;
  label: string;
  bg: string;
  icon: string;
}> = [
  {
    slug: "paid-votes-20",
    label: "Paid votes",
    bg: "bg-[#fff1e3]",
    icon: "/assets/payments/cat-vote.svg",
  },
  {
    slug: "seller-fee",
    label: "Seller fee",
    bg: "bg-[#eaf0fd]",
    icon: "/assets/payments/cat-bag.svg",
  },
  {
    slug: "home-banner-7d",
    label: "Adverts",
    bg: "bg-[#eaf0fd]",
    icon: "/assets/payments/cat-horn.svg",
  },
  {
    slug: "campaign-boost",
    label: "Campaigns",
    bg: "bg-[#fff1e3]",
    icon: "/assets/payments/cat-flag.svg",
  },
];

const BADGE_STYLE: Record<PaymentCategory, { bg: string; icon: string }> = {
  adverts: { bg: "bg-[#071a52]", icon: "/assets/payments/badge-horn.svg" },
  votes: { bg: "bg-[#ff7a00]", icon: "/assets/payments/badge-vote.svg" },
  seller: { bg: "bg-[#0a47c2]", icon: "/assets/payments/badge-bag.svg" },
  campaigns: { bg: "bg-[#7a54c7]", icon: "/assets/payments/badge-flag.svg" },
};

interface PaymentsOverviewCache {
  dueItem: PaymentItemRecord | null;
  recentTransactions: PaymentTransactionRecord[];
}

export default function PaymentsPage() {
  const router = useRouter();
  const [dueItem, setDueItem] = useState<PaymentItemRecord | null>(null);
  const [recent, setRecent] = useState<PaymentTransactionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2400);
  }, []);

  const loadOverview = useCallback(
    async (isPull = false) => {
      try {
        const res = await paymentsApi.getOverview();
        setDueItem(res.dueItem);
        setRecent(res.recentTransactions);
        setCached("payments:overview", {
          dueItem: res.dueItem,
          recentTransactions: res.recentTransactions,
        });
        if (isPull) triggerHaptic(6);
      } catch {
        if (isPull) showToast("Could not refresh payments.");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<PaymentsOverviewCache>("payments:overview");
      if (active && cached) {
        setDueItem(cached.dueItem);
        setRecent(cached.recentTransactions);
        setLoading(false);
      }
      if (active) await loadOverview(false);
    })();
    return () => {
      active = false;
    };
  }, [loadOverview]);

  const featuredDue = dueItem ?? {
    id: "default",
    slug: "home-banner-7d",
    category: "adverts" as PaymentCategory,
    title: "Home banner · 7 days",
    shortTitle: "Home banner",
    subtitle: "Advert placement · Home banner",
    amountKobo: 250000,
    serviceChargeKobo: 0,
    totalKobo: 250000,
    isDefaultDue: true,
  };

  return (
    <PhaseGate minPhase={7} title="Payments Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        {/* Fixed Header */}
        <header className="native-chrome pwa-safe-top z-30 shrink-0 bg-white/95 px-6 pb-3 pt-2 backdrop-blur-md">
          <h1 className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-[#071a52]">
            Payments
          </h1>
        </header>

        {/* Scrollable Content */}
        <PullToRefresh
          onRefresh={() => loadOverview(true)}
          scrollKey="payments"
          className="px-6 pb-8 pt-2"
        >
          {/* Due Now Navy Card */}
          <FadeUp>
            <div className="relative overflow-hidden rounded-[28px] bg-[#071a52] px-[22px] pb-[20px] pt-[24px]">
              <Image
                src="/assets/payments/due-ring.svg"
                alt=""
                width={210}
                height={210}
                unoptimized
                className="pointer-events-none absolute -top-[80px] left-[230px] size-[210px]"
              />
              <p className="relative z-10 text-[11px] font-extrabold uppercase tracking-[0.2px] text-[#b9c6ea]">
                DUE NOW
              </p>
              <p className="relative z-10 mt-2 text-[40px] font-extrabold leading-[1.15] tracking-[-0.8px] text-white">
                {formatNaira(featuredDue.totalKobo)}
              </p>
              <p className="relative z-10 mt-2 text-[12px] font-medium text-[#b9c6ea]">
                {featuredDue.subtitle}
              </p>
              <Link
                href={`/payments/checkout?item=${encodeURIComponent(featuredDue.slug)}`}
                prefetch
                onPointerDown={() =>
                  router.prefetch(
                    `/payments/checkout?item=${encodeURIComponent(featuredDue.slug)}`
                  )
                }
                onClick={() => triggerHaptic(8)}
                className="native-press relative z-10 mt-4 flex h-[42px] w-full items-center justify-center rounded-[14px] bg-[#ff7a00] text-[14px] font-bold text-[#111111]"
              >
                Pay now
              </Link>
            </div>
          </FadeUp>

          {/* What are you paying for? */}
          <section className="mt-7">
            <h2 className="text-[17px] font-bold text-[#111111]">
              What are you paying for?
            </h2>
            <div className="mt-3.5 grid grid-cols-2 gap-3">
              {PAY_CATEGORIES.map((cat) => {
                const href = `/payments/checkout?item=${encodeURIComponent(cat.slug)}`;
                return (
                  <Link
                    key={cat.slug}
                    href={href}
                    prefetch
                    onPointerDown={() => router.prefetch(href)}
                    onClick={() => triggerHaptic(6)}
                    className={cn(
                      "native-press flex h-[88px] flex-col justify-between rounded-[22px] p-4",
                      cat.bg
                    )}
                  >
                    <Image
                      src={cat.icon}
                      alt=""
                      width={26}
                      height={26}
                      unoptimized
                      className="size-[26px]"
                    />
                    <span className="text-[13px] font-bold text-[#111111]">
                      {cat.label}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          {/* Recent */}
          <section className="mt-7">
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-bold text-[#111111]">Recent</h2>
              <Link
                href="/payments/history"
                prefetch
                onPointerDown={() => router.prefetch("/payments/history")}
                onClick={() => triggerHaptic(6)}
                className="native-press text-[13px] font-bold text-[#0a47c2]"
              >
                See all
              </Link>
            </div>

            {loading ? (
              <div className="mt-3 space-y-2.5">
                {[0, 1].map((i) => (
                  <div
                    key={i}
                    className="h-[68px] animate-pulse rounded-[16px] bg-[#f4f6fb]"
                  />
                ))}
              </div>
            ) : recent.length === 0 ? (
              <div className="mt-3 rounded-[18px] bg-[#f4f6fb] px-5 py-7 text-center">
                <p className="text-[13px] font-bold text-[#071a52]">
                  No payments yet
                </p>
              </div>
            ) : (
              <div className="mt-2 divide-y divide-[#f2f4f8]">
                {recent.slice(0, 3).map((tx) => {
                  const badge = BADGE_STYLE[tx.category] ?? BADGE_STYLE.adverts;
                  const href = `/payments/receipt/${encodeURIComponent(tx.reference)}`;
                  const statusLabel =
                    tx.status === "successful"
                      ? "Successful"
                      : tx.status === "failed"
                        ? "Failed"
                        : "Pending";
                  return (
                    <Link
                      key={tx.id}
                      href={href}
                      prefetch
                      onPointerDown={() => {
                        router.prefetch(href);
                        setCached(`payment:tx:${tx.reference}`, tx);
                      }}
                      onClick={() => triggerHaptic(6)}
                      className="native-press flex h-[68px] items-center justify-between gap-3"
                    >
                      <div className="flex min-w-0 items-center gap-3.5">
                        <div
                          className={cn(
                            "flex size-[44px] shrink-0 items-center justify-center rounded-[14px]",
                            badge.bg
                          )}
                        >
                          <Image
                            src={badge.icon}
                            alt=""
                            width={22}
                            height={22}
                            unoptimized
                            className="size-[22px]"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[14px] font-bold text-[#111111]">
                            {tx.shortTitle}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] font-normal text-[#5b6472]">
                            {formatPaymentDate(tx.paidAt || tx.createdAt, false)}{" "}
                            · {statusLabel}
                          </p>
                        </div>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 text-[13px] font-extrabold",
                          tx.status === "failed"
                            ? "text-[#c62828]"
                            : "text-[#111111]"
                        )}
                      >
                        {formatNaira(tx.totalKobo)}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </PullToRefresh>

        <BottomTabBar
          activeTab="pay"
          onUpcomingTab={(label, phase) =>
            showToast(`${label} arrives in ${phase}.`)
          }
          onProfileTap={() => showToast("Profile arrives in the next phase.")}
        />

        <AnimatePresence>
          {toast && (
            <motion.div
              key="payments-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: STANDARD_EASE }}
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
