"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  formatNaira,
  formatPaymentDate,
  formatPaymentMethod,
  paymentsApi,
  type PaymentTransactionRecord,
} from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { shareReceipt } from "@/lib/receipt-image";
import { cn } from "@/lib/utils";

export default function ReceiptPage() {
  const params = useParams<{ reference: string }>();
  const router = useRouter();
  const reference = decodeURIComponent(params?.reference ?? "");

  const [tx, setTx] = useState<PaymentTransactionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2400);
  }, []);

  useEffect(() => {
    if (!reference) return;
    let active = true;

    (async () => {
      const cached = getCached<PaymentTransactionRecord>(
        `payment:tx:${reference}`
      );
      if (active && cached) {
        setTx(cached);
        setLoading(false);
      }
      try {
        const res = await paymentsApi.getReceipt(reference);
        if (!active) return;
        setTx(res.transaction);
        setCached(`payment:tx:${reference}`, res.transaction);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
        } else {
          showToast("Could not load receipt.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [reference, router, showToast]);

  const handleShare = async () => {
    if (!tx || sharing) return;
    triggerHaptic(8);
    setSharing(true);
    try {
      const result = await shareReceipt(tx);
      if (result === "downloaded") {
        showToast("Receipt saved.");
      } else if (result === "copied") {
        showToast("Receipt copied.");
      }
    } finally {
      setSharing(false);
    }
  };

  const isFailed = tx?.status === "failed";

  return (
    <PhaseGate minPhase={7} title="Payments Paused">
      <MobileShell
        surface="muted"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/payments/history"
      >
        <PageTopBar
          title="Receipt"
          backHref="/payments/history"
          showHome
          className="bg-[#f4f6fb]/95"
        />

        {/* Scrollable Ticket Receipt Card */}
        <div className="native-scroll min-h-0 flex-1 px-6 pb-6 pt-3">
          {loading || !tx ? (
            <div className="h-[520px] w-full animate-pulse rounded-[24px] bg-white" />
          ) : (
            <FadeUp>
              <div className="relative overflow-hidden rounded-[24px] bg-white pb-8 pt-7 shadow-[0_2px_10px_rgba(7,26,82,0.04)]">
                {/* Status Circle */}
                <div
                  className={cn(
                    "mx-auto flex size-[64px] items-center justify-center rounded-full",
                    isFailed ? "bg-[#fdecec]" : "bg-[#e6f6e6]"
                  )}
                >
                  {isFailed ? (
                    <X className="size-8 stroke-[2.5] text-[#c62828]" />
                  ) : (
                    <Image
                      src="/assets/payments/check-receipt-green.svg"
                      alt=""
                      width={32}
                      height={32}
                      unoptimized
                      className="size-[32px]"
                    />
                  )}
                </div>

                {/* Amount */}
                <p className="mt-4 text-center text-[36px] font-extrabold leading-tight text-[#071a52]">
                  {formatNaira(tx.totalKobo)}
                </p>

                <p
                  className={cn(
                    "mt-1.5 text-center text-[13px] font-bold",
                    isFailed ? "text-[#c62828]" : "text-[#1e6b1e]"
                  )}
                >
                  {isFailed
                    ? "Payment failed"
                    : tx.status === "pending"
                      ? "Payment pending"
                      : "Payment successful"}
                </p>

                {/* Perforated Divider with #f4f6fb Side Cutouts */}
                <div className="relative my-7 flex items-center">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[12px] size-[24px] rounded-full bg-[#f4f6fb]"
                  />
                  <div className="mx-5 w-full border-t-2 border-dashed border-[#e6e9f0]" />
                  <span
                    aria-hidden="true"
                    className="absolute -right-[12px] size-[24px] rounded-full bg-[#f4f6fb]"
                  />
                </div>

                {/* Receipt Details */}
                <div className="space-y-4 px-6">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] font-normal text-[#5b6472]">
                      Item
                    </span>
                    <span className="truncate text-right text-[12px] font-bold text-[#111111]">
                      {tx.title}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] font-normal text-[#5b6472]">
                      Paid by
                    </span>
                    <span className="truncate text-right text-[12px] font-bold text-[#111111]">
                      {tx.paidBy}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] font-normal text-[#5b6472]">
                      Method
                    </span>
                    <span className="text-right text-[12px] font-bold text-[#111111]">
                      {formatPaymentMethod(tx.method)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] font-normal text-[#5b6472]">
                      Date
                    </span>
                    <span className="text-right text-[12px] font-bold text-[#111111]">
                      {formatPaymentDate(tx.paidAt || tx.createdAt, true)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[12px] font-normal text-[#5b6472]">
                      Reference
                    </span>
                    <span className="text-right text-[12px] font-bold text-[#111111]">
                      {tx.reference}
                    </span>
                  </div>
                </div>

                <p className="mt-10 px-6 text-center text-[11px] font-normal text-[#5b6472]">
                  SANTP EdTech Academy · Official receipt
                </p>
              </div>
            </FadeUp>
          )}
        </div>

        {/* Fixed Bottom Actions */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 space-y-3 bg-[#f4f6fb]/95 px-6 pt-2 backdrop-blur-md">
          <button
            type="button"
            disabled={sharing || !tx}
            onClick={() => void handleShare()}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2] disabled:opacity-60"
          >
            Share receipt
          </button>

          <Link
            href="/payments"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Done
          </Link>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="receipt-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-36 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}
