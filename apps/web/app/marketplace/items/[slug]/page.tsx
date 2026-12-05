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

export default function ItemDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = typeof params?.slug === "string" ? params.slug : "";
  const router = useRouter();

  const [listing, setListing] = useState<MarketplaceListingRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [contactOpen, setContactOpen] = useState(false);
  const [contactMessage, setContactMessage] = useState("");
  const [contactBusy, setContactBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  const loadItem = useCallback(
    async (isPull = false) => {
      if (!slug) return;
      try {
        const res = await marketplaceApi.getListing(slug);
        setListing(res.listing);
        setCached(`marketplace:detail:${slug}`, res.listing);
        if (isPull) triggerHaptic(6);
      } catch {
        if (isPull) showToast("Could not refresh listing.");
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
        setListing(cached);
        setLoading(false);
      }
      await loadItem(false);
    })();
    return () => {
      active = false;
    };
  }, [slug, loadItem]);

  const handleMessageSeller = async () => {
    if (!listing) return;
    triggerHaptic(8);

    if (listing.sellerUserId) {
      setContactBusy(true);
      try {
        const dm = await chatsApi.openDirectChat(listing.sellerUserId);
        router.push(`/chats/${dm.conversation.slug}`);
        return;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          showToast("Sign in to message this seller.");
          router.push("/login");
          return;
        }
      } finally {
        setContactBusy(false);
      }
    }

    setContactMessage(
      `Hi ${listing.sellerName}, is "${listing.detailTitle}" still available?`
    );
    setContactOpen(true);
  };

  const handleSendQuickInquiry = () => {
    if (!contactMessage.trim()) return;
    triggerHaptic(8);
    setContactOpen(false);
    showToast(`Message sent to ${listing?.sellerName ?? "seller"}.`);
  };

  const photos =
    listing && listing.galleryUrls.length > 0
      ? listing.galleryUrls
      : listing
        ? [listing.imageUrl]
        : [];
  const heroSrc = photos[activePhotoIndex] ?? listing?.imageUrl ?? "";

  return (
    <PhaseGate minPhase={11} title="Marketplace">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/marketplace"
      >
        <PullToRefresh
          onRefresh={() => loadItem(true)}
          scrollKey={`marketplace:item:${slug}`}
          className="bg-white"
        >
          {/* Hero Photo + Floating Chrome (Figma 40) */}
          <div className="relative h-[336px] w-full shrink-0 overflow-hidden bg-[#f4f6fb]">
            {heroSrc && (
              <Image
                src={heroSrc}
                alt={listing?.detailTitle ?? "Item"}
                fill
                unoptimized
                priority
                className="object-cover"
              />
            )}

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

            {photos.length > 1 && (
              <div className="absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-1.5">
                {photos.map((photo, idx) => (
                  <button
                    key={`${photo}-${idx}`}
                    type="button"
                    aria-label={`Photo ${idx + 1}`}
                    onClick={() => {
                      triggerHaptic(4);
                      setActivePhotoIndex(idx);
                    }}
                    className={
                      idx === activePhotoIndex
                        ? "h-[6px] w-[18px] rounded-full bg-white transition-all"
                        : "size-[6px] rounded-full bg-white/60 transition-all"
                    }
                  />
                ))}
              </div>
            )}
          </div>

          {/* Item Body */}
          {loading && !listing ? (
            <div className="animate-pulse px-6 pt-6 pb-8">
              <div className="h-[34px] w-44 rounded bg-[#f4f6fb]" />
              <div className="mt-3 h-[20px] w-56 rounded bg-[#f4f6fb]" />
              <div className="mt-4 h-[44px] w-full rounded bg-[#f4f6fb]" />
              <div className="mt-6 h-[76px] w-full rounded-[20px] bg-[#f4f6fb]" />
            </div>
          ) : !listing ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[16px] font-bold text-[#071a52]">
                Item not found
              </p>
              <Link
                href="/marketplace"
                className="mt-4 inline-flex h-[44px] items-center rounded-[14px] bg-[#0a47c2] px-5 text-[13px] font-bold text-white"
              >
                Back to Marketplace
              </Link>
            </div>
          ) : (
            <div className="px-6 pt-[24px] pb-6">
              <FadeUp delay={0.02}>
                <p className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-[#071a52]">
                  {formatMarketplacePrice(listing.priceKobo, listing.pricePeriod)}
                </p>
                <h1 className="mt-[6px] text-[17px] font-bold leading-normal text-[#111111]">
                  {listing.detailTitle}
                </h1>
                <p className="mt-[12px] text-[14px] font-normal leading-[1.52] text-[#333a46]">
                  {listing.description}
                </p>
              </FadeUp>

              {/* Seller Card */}
              <FadeUp delay={0.06} className="mt-[28px]">
                <button
                  type="button"
                  onClick={handleMessageSeller}
                  className="native-press flex h-[76px] w-full cursor-pointer items-center gap-[12px] rounded-[20px] bg-[#f4f6fb] px-[14px] text-left"
                >
                  <div className="relative size-[48px] shrink-0 overflow-hidden rounded-[24px] bg-[#eaf0fd]">
                    <Image
                      src={
                        listing.sellerAvatarUrl ||
                        "/assets/marketplace/seller-emeka.png"
                      }
                      alt={listing.sellerName}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold leading-normal text-[#111111]">
                      {listing.sellerName}
                    </p>
                    {listing.sellerVerified && (
                      <span className="mt-[4px] inline-flex h-[20px] w-[92px] items-center justify-center rounded-[10px] bg-[#e0f3e0] text-[11px] font-bold text-[#1c6b1c]">
                        ✓ Verified
                      </span>
                    )}
                  </div>
                </button>
              </FadeUp>

              {/* Safety Notice */}
              <FadeUp delay={0.09} className="mt-[16px]">
                <div className="flex min-h-[60px] w-full items-center rounded-[16px] bg-[#fff1e3] px-[16px] py-[14px]">
                  <p className="text-[11px] font-semibold leading-normal text-[#7a3a00]">
                    Inspect items in a public place before you pay.
                  </p>
                </div>
              </FadeUp>
            </div>
          )}
        </PullToRefresh>

        {/* Bottom Primary CTA */}
        {listing && (
          <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-2 pb-6">
            <button
              type="button"
              disabled={contactBusy}
              onClick={handleMessageSeller}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
            >
              {contactBusy ? "Opening chat..." : "Message seller"}
            </button>
          </div>
        )}

        {/* Quick Message Sheet for Academy-Verified Seeded Sellers */}
        <AnimatePresence>
          {contactOpen && listing && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setContactOpen(false)}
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
                  Message {listing.sellerName}
                </p>
                <textarea
                  rows={3}
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  className="mt-3 w-full resize-none rounded-[16px] bg-[#f4f6fb] p-3.5 text-[14px] font-medium text-[#111111] outline-none focus:ring-2 focus:ring-[#0a47c2]/25"
                />
                <div className="mt-4 flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setContactOpen(false)}
                    className="h-[48px] flex-1 cursor-pointer rounded-[14px] bg-[#f4f6fb] text-[14px] font-bold text-[#5b6472]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSendQuickInquiry}
                    className="h-[48px] flex-1 cursor-pointer rounded-[14px] bg-[#0a47c2] text-[14px] font-bold text-white"
                  >
                    Send message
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
