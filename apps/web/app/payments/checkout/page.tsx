"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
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
  type PaymentItemRecord,
  type PaymentMethod,
  paymentsApi,
} from "@/lib/api";
import { invalidateCache, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const METHODS: Array<{
  key: PaymentMethod;
  label: string;
  subtitle: string;
  activeIcon: string;
  inactiveIcon: string;
}> = [
  {
    key: "card",
    label: "Card",
    subtitle: "Debit or credit card",
    activeIcon: "/assets/payments/method-card-active.svg",
    inactiveIcon: "/assets/payments/method-card-inactive.svg",
  },
  {
    key: "bank_transfer",
    label: "Bank transfer",
    subtitle: "Pay to a one-time account",
    activeIcon: "/assets/payments/method-bank-active.svg",
    inactiveIcon: "/assets/payments/method-bank-inactive.svg",
  },
  {
    key: "ussd",
    label: "USSD",
    subtitle: "Pay with a short code",
    activeIcon: "/assets/payments/method-ussd-active.svg",
    inactiveIcon: "/assets/payments/method-ussd-inactive.svg",
  },
];

const FALLBACK_ITEMS: Record<string, PaymentItemRecord> = {
  "home-banner-7d": {
    id: "home-banner-7d",
    slug: "home-banner-7d",
    category: "adverts",
    title: "Home banner · 7 days",
    shortTitle: "Home banner",
    subtitle: "Advert placement · Home banner",
    amountKobo: 250000,
    serviceChargeKobo: 0,
    totalKobo: 250000,
    isDefaultDue: true,
  },
  "paid-votes-20": {
    id: "paid-votes-20",
    slug: "paid-votes-20",
    category: "votes",
    title: "20 votes",
    shortTitle: "20 votes",
    subtitle: "Pageant voting bundle · 20 votes",
    amountKobo: 100000,
    serviceChargeKobo: 0,
    totalKobo: 100000,
    isDefaultDue: false,
  },
  "seller-fee": {
    id: "seller-fee",
    slug: "seller-fee",
    category: "seller",
    title: "Seller fee",
    shortTitle: "Seller fee",
    subtitle: "Verified campus seller registration",
    amountKobo: 300000,
    serviceChargeKobo: 0,
    totalKobo: 300000,
    isDefaultDue: false,
  },
  "campaign-boost": {
    id: "campaign-boost",
    slug: "campaign-boost",
    category: "campaigns",
    title: "Campaign boost",
    shortTitle: "Campaign boost",
    subtitle: "Featured student campaign promotion",
    amountKobo: 150000,
    serviceChargeKobo: 0,
    totalKobo: 150000,
    isDefaultDue: false,
  },
};

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const slug = searchParams.get("item") || "home-banner-7d";

  const [item, setItem] = useState<PaymentItemRecord>(
    FALLBACK_ITEMS[slug] ?? FALLBACK_ITEMS["home-banner-7d"]
  );
  const [method, setMethod] = useState<PaymentMethod>("card");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await paymentsApi.getItem(slug);
        if (active && res.item) setItem(res.item);
      } catch {
        // Keep matching fallback
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const handlePay = async () => {
    if (submitting) return;
    triggerHaptic(10);
    setSubmitting(true);
    try {
      const res = await paymentsApi.checkout({
        itemSlug: item.slug,
        method,
      });

      invalidateCache("payments:overview");
      invalidateCache("payments:history");
      setCached(`payment:tx:${res.transaction.reference}`, res.transaction);

      if (res.authorizationUrl) {
        window.location.href = res.authorizationUrl;
        return;
      }

      router.replace(
        `/payments/success/${encodeURIComponent(res.transaction.reference)}`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        showToast("Please log in to complete payment.");
        router.push("/login");
      } else {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not process payment right now."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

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
        <PageTopBar title="Checkout" backHref="/payments" showHome={false} />

        {/* Scrollable Checkout Body */}
        <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-4">
          <FadeUp>
            {/* Order Summary Card */}
            <div className="rounded-[24px] bg-[#f4f6fb] px-5 py-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-[#5b6472]">
                  {item.title}
                </span>
                <span className="shrink-0 text-[13px] font-bold text-[#111111]">
                  {formatNaira(item.amountKobo)}
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-[13px] font-medium text-[#5b6472]">
                  Service charge
                </span>
                <span className="shrink-0 text-[13px] font-bold text-[#111111]">
                  {formatNaira(item.serviceChargeKobo)}
                </span>
              </div>

              <div className="my-5 h-px w-full bg-[#d5dae6]" />

              <div className="flex items-center justify-between gap-3">
                <span className="text-[15px] font-bold text-[#111111]">
                  Total
                </span>
                <span className="text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-[#071a52]">
                  {formatNaira(item.totalKobo)}
                </span>
              </div>
            </div>

            {/* Pay with */}
            <section className="mt-7">
              <h2 className="text-[17px] font-bold text-[#111111]">Pay with</h2>
              <div className="mt-3.5 space-y-3">
                {METHODS.map((opt) => {
                  const selected = method === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        setMethod(opt.key);
                      }}
                      className={cn(
                        "native-press flex h-[74px] w-full cursor-pointer items-center justify-between rounded-[20px] px-[18px] text-left transition-colors",
                        selected
                          ? "border-2 border-[#0a47c2] bg-[#eaf0fd]"
                          : "border border-[#e6e9f0] bg-white"
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-4">
                        <Image
                          src={selected ? opt.activeIcon : opt.inactiveIcon}
                          alt=""
                          width={26}
                          height={26}
                          unoptimized
                          className="size-[26px] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-[14px] font-bold text-[#111111]">
                            {opt.label}
                          </p>
                          <p className="mt-0.5 text-[11px] font-normal text-[#5b6472]">
                            {opt.subtitle}
                          </p>
                        </div>
                      </div>

                      <Image
                        src={
                          selected
                            ? "/assets/payments/radio-selected.svg"
                            : "/assets/payments/radio-unselected.svg"
                        }
                        alt=""
                        width={20}
                        height={20}
                        unoptimized
                        className="size-[20px] shrink-0"
                      />
                    </button>
                  );
                })}
              </div>
            </section>
          </FadeUp>
        </div>

        {/* Fixed Bottom Security Line & Pay Button */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white/95 px-6 pt-3 backdrop-blur-md">
          <div className="mb-3.5 flex items-center justify-center gap-1.5">
            <Image
              src="/assets/payments/icon-lock.svg"
              alt=""
              width={16}
              height={16}
              unoptimized
              className="size-[16px]"
            />
            <span className="text-[12px] font-medium text-[#5b6472]">
              Payments are handled securely
            </span>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handlePay()}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Processing..." : `Pay ${formatNaira(item.totalKobo)}`}
          </button>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="checkout-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-28 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}

export default function CheckoutPage() {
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
      <CheckoutContent />
    </Suspense>
  );
}
