"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { chatsApi } from "@/lib/api";
import {
  ApiError,
  formatMarketplacePrice,
  marketplaceApi,
  type MarketplaceListingRecord,
} from "@/lib/api-marketplace";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const INSPECTION_SLOTS = [
  "Today · 4:00 PM",
  "Tomorrow · 10:00 AM",
  "Tomorrow · 2:00 PM",
];

export default function LodgeDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const router = useRouter();

  const [lodge, setLodge] = useState<MarketplaceListingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(INSPECTION_SLOTS[0]);
  const [contactBusy, setContactBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  const loadLodge = useCallback(
    async (isPull = false) => {
      if (!slug) return;
      try {
        const res = await marketplaceApi.getListing(slug);
        setLodge(res.listing);
        setCached(`marketplace:detail:${slug}`, res.listing);
        if (isPull) triggerHaptic(6);
      } catch {
        if (isPull) showToast("Could not refresh lodge details.");
      } finally {
        setLoading(false);
      }
    },
    [slug, showToast]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!slug) return;
      const cached = getCached<MarketplaceListingRecord>(
        `marketplace:detail:${slug}`
      );
      if (active && cached) {
        setLodge(cached);
        setLoading(false);
      }
      await loadLodge(false);
    })();
    return () => {
      active = false;
    };
  }, [slug, loadLodge]);

  const handleRequestInspection = async () => {
    if (!lodge) return;
    triggerHaptic(8);

    if (lodge.sellerUserId) {
      setContactBusy(true);
      try {
        const dm = await chatsApi.openDirectChat(lodge.sellerUserId);
        router.push(`/chats/${dm.conversation.slug}`);
        return;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          showToast("Sign in to request an inspection.");
          router.push("/login");
          return;
        }
      } finally {
        setContactBusy(false);
      }
    }

    setSheetOpen(true);
  };

  const handleConfirmInspection = () => {
    triggerHaptic(8);
    setSheetOpen(false);
    showToast(`Inspection requested for ${selectedSlot}.`);
  };

  const heroSrc = lodge?.galleryUrls[0] ?? lodge?.imageUrl ?? "";
  const amenities =
    lodge && lodge.amenities.length > 0
      ? lodge.amenities
      : ["Water", "Private bath", "Fenced"];

  return (
    <PhaseGate minPhase={11} title="Marketplace">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/marketplace?tab=accommodation"
      >
        <PullToRefresh
          onRefresh={() => loadLodge(true)}
          scrollKey={`marketplace:lodge:${slug}`}
          className="bg-white"
        >
          {/* Hero Photo with Top Scrim + Floating Chrome (Figma 41) */}
          <div className="relative h-[336px] w-full shrink-0 overflow-hidden bg-[#071a52]">
            {heroSrc && (
              <Image
                src={heroSrc}
                alt={lodge?.detailTitle ?? "Campus lodge"}
                fill
                unoptimized
                priority
                className="object-cover"
              />
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[rgba(7,26,82,0.8)] to-[35%] to-[rgba(7,26,82,0)]"
            />

            <div className="pwa-safe-top absolute inset-x-6 top-0 z-20 flex items-center justify-between pt-3">
              <button
                type="button"
                aria-label="Go back"
                onClick={() => {
                  triggerHaptic(6);
                  router.back();
                }}
                className="native-press flex size-[44px] cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
              >
                <Image
                  src="/assets/marketplace/icon-back.svg"
                  alt=""
                  width={24}
                  height={24}
                  unoptimized
                  className="size-[24px]"
                />
              </button>

              <Link
                href="/home"
                aria-label="Home"
                onClick={() => triggerHaptic(6)}
                className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
              >
                <Image
                  src="/assets/marketplace/icon-home.svg"
                  alt=""
                  width={20}
                  height={20}
                  unoptimized
                  className="size-[20px]"
                />
              </Link>
            </div>
          </div>

          {/* Lodge Details */}
          {loading && !lodge ? (
            <div className="animate-pulse px-6 pt-6 pb-8">
              <div className="h-[32px] w-48 rounded bg-[#f4f6fb]" />
              <div className="mt-3 h-[20px] w-56 rounded bg-[#f4f6fb]" />
              <div className="mt-3 h-[16px] w-44 rounded bg-[#f4f6fb]" />
              <div className="mt-5 grid grid-cols-3 gap-2.5">
                <div className="h-[36px] rounded-[18px] bg-[#f4f6fb]" />
                <div className="h-[36px] rounded-[18px] bg-[#f4f6fb]" />
                <div className="h-[36px] rounded-[18px] bg-[#f4f6fb]" />
              </div>
              <div className="mt-6 h-[76px] w-full rounded-[20px] bg-[#f4f6fb]" />
            </div>
          ) : !lodge ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[16px] font-bold text-[#071a52]">
                Lodge not found
              </p>
              <Link
                href="/marketplace?tab=accommodation"
                className="mt-4 inline-flex h-[44px] items-center rounded-[14px] bg-[#0a47c2] px-5 text-[13px] font-bold text-white"
              >
                Back to Accommodation
              </Link>
            </div>
          ) : (
            <div className="px-6 pt-[24px] pb-6">
              <FadeUp delay={0.02}>
                <p className="text-[26px] font-extrabold leading-[1.2] tracking-[-0.52px] text-[#071a52]">
                  {formatMarketplacePrice(
                    lodge.priceKobo,
                    lodge.pricePeriod ?? "year"
                  )}
                </p>
                <h1 className="mt-[6px] text-[17px] font-bold leading-normal text-[#111111]">
                  {lodge.detailTitle}
                </h1>

                {lodge.location && (
                  <div className="mt-[10px] flex items-center gap-[6px]">
                    <Image
                      src="/assets/marketplace/icon-pin-orange.svg"
                      alt=""
                      width={18}
                      height={18}
                      unoptimized
                      className="size-[18px] shrink-0"
                    />
                    <p className="text-[13px] font-medium leading-normal text-[#5b6472]">
                      {lodge.location}
                    </p>
                  </div>
                )}
              </FadeUp>

              {/* Amenity Chips */}
              <FadeUp delay={0.05} className="mt-[20px]">
                <div className="grid grid-cols-3 gap-[10px]">
                  {amenities.map((amenity) => (
                    <div
                      key={amenity}
                      className="flex h-[36px] items-center justify-center rounded-[18px] bg-[#f4f6fb] px-2 text-center text-[12px] font-bold text-[#5b6472]"
                    >
                      <span className="truncate">{amenity}</span>
                    </div>
                  ))}
                </div>
              </FadeUp>

              {/* Seller Card */}
              <FadeUp delay={0.08} className="mt-[24px]">
                <button
                  type="button"
                  onClick={handleRequestInspection}
                  className="native-press flex h-[76px] w-full cursor-pointer items-center gap-[12px] rounded-[20px] bg-[#f4f6fb] px-[14px] text-left"
                >
                  <div className="relative size-[48px] shrink-0 overflow-hidden rounded-[24px] bg-[#eaf0fd]">
                    <Image
                      src={
                        lodge.sellerAvatarUrl ||
                        "/assets/marketplace/seller-emeka.png"
                      }
                      alt={lodge.sellerName}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold leading-normal text-[#111111]">
                      {lodge.sellerName}
                    </p>
                    {lodge.sellerVerified && (
                      <span className="mt-[4px] inline-flex h-[20px] w-[92px] items-center justify-center rounded-[10px] bg-[#e0f3e0] text-[11px] font-bold text-[#1c6b1c]">
                        ✓ Verified
                      </span>
                    )}
                  </div>
                </button>
              </FadeUp>
            </div>
          )}
        </PullToRefresh>

        {/* Bottom Primary CTA */}
        {lodge && (
          <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-2 pb-6">
            <button
              type="button"
              disabled={contactBusy}
              onClick={handleRequestInspection}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
            >
              {contactBusy ? "Opening chat..." : "Request inspection"}
            </button>
          </div>
        )}

        {/* Inspection Slot Picker Sheet */}
        <AnimatePresence>
          {sheetOpen && lodge && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSheetOpen(false)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4"
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 30, opacity: 0 }}
                transition={{ duration: 0.24, ease: STANDARD_EASE }}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[390px] rounded-[24px] bg-white p-5 shadow-xl"
              >
                <p className="text-[16px] font-bold text-[#071a52]">
                  Request inspection
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  {INSPECTION_SLOTS.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => {
                        triggerHaptic(5);
                        setSelectedSlot(slot);
                      }}
                      className={cn(
                        "flex h-[46px] w-full cursor-pointer items-center justify-between rounded-[14px] border px-4 text-[13px] font-bold transition-colors",
                        selectedSlot === slot
                          ? "border-[#0a47c2] bg-[#eaf0fd] text-[#0a47c2]"
                          : "border-[#e6e9f0] bg-white text-[#111111]"
                      )}
                    >
                      <span>{slot}</span>
                      {selectedSlot === slot && <span>✓</span>}
                    </button>
                  ))}
                </div>
                <div className="mt-4 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSheetOpen(false)}
                    className="h-[48px] flex-1 cursor-pointer rounded-[14px] bg-[#f4f6fb] text-[14px] font-bold text-[#5b6472]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmInspection}
                    className="h-[48px] flex-1 cursor-pointer rounded-[14px] bg-[#0a47c2] text-[14px] font-bold text-white"
                  >
                    Confirm
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#071a52] px-4 py-2 text-[12px] font-bold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}
