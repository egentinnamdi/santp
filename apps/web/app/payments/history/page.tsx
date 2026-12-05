"use client";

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
import {
  ApiError,
  formatNaira,
  formatPaymentDate,
  type PaymentCategory,
  paymentsApi,
  type PaymentTransactionRecord,
} from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const BADGE_STYLE: Record<PaymentCategory, { bg: string; icon: string }> = {
  adverts: { bg: "bg-[#071a52]", icon: "/assets/payments/badge-horn.svg" },
  votes: { bg: "bg-[#ff7a00]", icon: "/assets/payments/badge-vote.svg" },
  seller: { bg: "bg-[#0a47c2]", icon: "/assets/payments/badge-bag.svg" },
  campaigns: { bg: "bg-[#7a54c7]", icon: "/assets/payments/badge-flag.svg" },
};

interface HistoryCache {
  totalPaidThisTermKobo: number;
  transactions: PaymentTransactionRecord[];
}

export default function PaymentHistoryPage() {
  const router = useRouter();
  const [totalPaidKobo, setTotalPaidKobo] = useState(0);
  const [transactions, setTransactions] = useState<PaymentTransactionRecord[]>(
    []
  );
  const [loading, setLoading] = useState(true);

  const loadHistory = useCallback(
    async (isPull = false) => {
      try {
        const res = await paymentsApi.listHistory();
        setTotalPaidKobo(res.totalPaidThisTermKobo);
        setTransactions(res.transactions);
        setCached("payments:history", {
          totalPaidThisTermKobo: res.totalPaidThisTermKobo,
          transactions: res.transactions,
        });
        if (isPull) triggerHaptic(6);
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
        }
      } finally {
        setLoading(false);
      }
    },
    [router]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<HistoryCache>("payments:history");
      if (active && cached) {
        setTotalPaidKobo(cached.totalPaidThisTermKobo);
        setTransactions(cached.transactions);
        setLoading(false);
      }
      if (active) await loadHistory(false);
    })();
    return () => {
      active = false;
    };
  }, [loadHistory]);

  const groupedByMonth = useMemo(() => {
    const groups: Array<{
      monthLabel: string;
      items: PaymentTransactionRecord[];
    }> = [];

    for (const tx of transactions) {
      const date = new Date(tx.paidAt || tx.createdAt);
      const monthLabel = date
        .toLocaleDateString("en-US", { month: "long" })
        .toUpperCase();
      const last = groups[groups.length - 1];
      if (!last || last.monthLabel !== monthLabel) {
        groups.push({ monthLabel, items: [tx] });
      } else {
        last.items.push(tx);
      }
    }
    return groups;
  }, [transactions]);

  return (
    <PhaseGate minPhase={7} title="Payments Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/payments"
      >
        <PageTopBar title="History" backHref="/payments" showHome={false} />

        <PullToRefresh
          onRefresh={() => loadHistory(true)}
          scrollKey="payments-history"
          className="pwa-safe-bottom px-6 pb-8 pt-4"
        >
          {/* Paid this term summary card */}
          <FadeUp>
            <div className="rounded-[22px] bg-[#eaf0fd] px-5 py-[18px]">
              <p className="text-[12px] font-medium text-[#5b6472]">
                Paid this term
              </p>
              <p className="mt-1 text-[28px] font-extrabold leading-[1.2] tracking-[-0.56px] text-[#071a52]">
                {formatNaira(totalPaidKobo)}
              </p>
            </div>
          </FadeUp>

          {/* Monthly Groups */}
          {loading ? (
            <div className="mt-6 space-y-3">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-[68px] animate-pulse rounded-[16px] bg-[#f4f6fb]"
                />
              ))}
            </div>
          ) : groupedByMonth.length === 0 ? (
            <div className="mt-6 rounded-[20px] bg-[#f4f6fb] px-5 py-10 text-center">
              <p className="text-[14px] font-bold text-[#071a52]">
                No payments yet
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {groupedByMonth.map((group) => (
                <section key={group.monthLabel}>
                  <p className="text-[11px] font-extrabold tracking-[0.2px] text-[#5b6472]">
                    {group.monthLabel}
                  </p>
                  <div className="mt-2 space-y-1">
                    {group.items.map((tx) => {
                      const badge =
                        BADGE_STYLE[tx.category] ?? BADGE_STYLE.adverts;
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
                                {formatPaymentDate(
                                  tx.paidAt || tx.createdAt,
                                  false
                                )}{" "}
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
                </section>
              ))}
            </div>
          )}
        </PullToRefresh>
      </MobileShell>
    </PhaseGate>
  );
}
