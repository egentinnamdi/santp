"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { SPRING_SNAPPY, STANDARD_EASE } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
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
import { downloadReceiptPng } from "@/lib/receipt-image";

export default function PaymentSuccessPage() {
  const params = useParams<{ reference: string }>();
  const router = useRouter();
  const reference = decodeURIComponent(params?.reference ?? "");

  const [tx, setTx] = useState<PaymentTransactionRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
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
        const res = await paymentsApi.verify(reference);
        if (!active) return;
        setTx(res.transaction);
        setCached(`payment:tx:${reference}`, res.transaction);
      } catch (err) {
        if (!active) return;
        if (err instanceof ApiError && err.status === 401) {
          router.replace("/login");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [reference, router]);

  const handleDownload = async () => {
    if (!tx || downloading) return;
    triggerHaptic(8);
    setDownloading(true);
    try {
      const ok = await downloadReceiptPng(tx);
      if (ok) {
        showToast("Receipt downloaded.");
      } else {
        router.push(`/payments/receipt/${encodeURIComponent(tx.reference)}`);
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <PhaseGate minPhase={7} title="Payments Paused">
      <MobileShell surface="navy" fixedLayout bleedTop bleedBottom>
        <div className="native-scroll flex min-h-0 flex-1 flex-col items-center justify-center px-8 pb-6 pt-16">
          {loading || !tx ? (
            <div className="h-[430px] w-full max-w-[326px] animate-pulse rounded-[28px] bg-white/15" />
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 18, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={SPRING_SNAPPY}
              className="relative w-full max-w-[326px] rounded-[28px] bg-white pb-6 pt-[76px] shadow-2xl"
            >
              {/* Floating Orange Check Badge */}
              <div className="absolute -top-[48px] left-1/2 flex size-[96px] -translate-x-1/2 items-center justify-center rounded-full bg-[#ff7a00] shadow-lg">
                <Image
                  src="/assets/payments/check-success-dark.svg"
                  alt=""
                  width={48}
                  height={48}
                  unoptimized
                  className="size-[48px]"
                />
              </div>

              <h1 className="px-6 text-center text-[21px] font-extrabold leading-[1.2] tracking-[-0.42px] text-[#071a52]">
                Payment successful
              </h1>

              <p className="mt-2.5 px-6 text-center text-[40px] font-extrabold leading-[1.2] tracking-[-0.8px] text-[#111111]">
                {formatNaira(tx.totalKobo)}
              </p>

              {/* Perforated Ticket Divider with Navy Side Cutouts */}
              <div className="relative my-6 flex items-center">
                <span
                  aria-hidden="true"
                  className="absolute -left-[14px] size-[28px] rounded-full bg-[#071a52]"
                />
                <div className="mx-6 w-full border-t-2 border-dashed border-[#c5ccda]" />
                <span
                  aria-hidden="true"
                  className="absolute -right-[14px] size-[28px] rounded-full bg-[#071a52]"
                />
              </div>

              {/* Detail Rows */}
              <div className="space-y-4 px-[26px]">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12px] font-medium text-[#5b6472]">
                    For
                  </span>
                  <span className="truncate text-right text-[12px] font-bold text-[#111111]">
                    {tx.title}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12px] font-medium text-[#5b6472]">
                    Method
                  </span>
                  <span className="text-right text-[12px] font-bold text-[#111111]">
                    {formatPaymentMethod(tx.method)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12px] font-medium text-[#5b6472]">
                    Date
                  </span>
                  <span className="text-right text-[12px] font-bold text-[#111111]">
                    {formatPaymentDate(tx.paidAt || tx.createdAt, true)}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <span className="text-[12px] font-medium text-[#5b6472]">
                    Reference
                  </span>
                  <Link
                    href={`/payments/receipt/${encodeURIComponent(tx.reference)}`}
                    className="text-right text-[12px] font-bold text-[#111111] underline-offset-2 hover:underline"
                  >
                    {tx.reference}
                  </Link>
                </div>
              </div>

              <div className="mt-6 px-[26px]">
                <button
                  type="button"
                  disabled={downloading}
                  onClick={() => void handleDownload()}
                  className="native-press flex h-[42px] w-full cursor-pointer items-center justify-center rounded-[14px] bg-[#eaf0fd] text-[13px] font-bold text-[#0a47c2] disabled:opacity-60"
                >
                  Download receipt
                </button>
              </div>
            </motion.div>
          )}
        </div>

        {/* Fixed Bottom Orange Done Button */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 px-6 pt-2">
          <Link
            href="/payments"
            onClick={() => triggerHaptic(6)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[18px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
          >
            Done
          </Link>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="success-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-white px-4 py-3 text-center text-[13px] font-bold text-[#071a52] shadow-xl"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}
