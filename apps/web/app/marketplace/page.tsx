"use client";

import { Search, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  FadeUp,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  formatMarketplacePrice,
  type ListingType,
  marketplaceApi,
  type MarketplaceListingRecord,
  type SellerProfileRecord,
} from "@/lib/api-marketplace";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

interface MarketplaceCachePayload {
  listings: MarketplaceListingRecord[];
  sellerProfile: SellerProfileRecord | null;
}

export default function MarketplacePage() {
  const router = useRouter();
  const [tab, setTab] = useState<ListingType>("item");
  const [listings, setListings] = useState<MarketplaceListingRecord[]>([]);
  const [sellerProfile, setSellerProfile] =
    useState<SellerProfileRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [toast, setToast] = useState<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2400);
  }, []);

  // Sync optional initial URL query params (?tab=accommodation&q=...)
  useEffect(() => {
    let active = true;
    (async () => {
      if (typeof window === "undefined") return;
      const params = new URLSearchParams(window.location.search);
      const urlTab = params.get("tab");
      const urlQ = params.get("q")?.trim() ?? "";
      if (active && urlTab === "accommodation") {
        setTab("accommodation");
      }
      if (active && urlQ.length > 0) {
        setSearchInput(urlQ);
        setDebouncedQuery(urlQ);
        setSearchOpen(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Debounce search query
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadMarketplace = useCallback(
    async (
      targetTab: ListingType,
      queryText: string,
      isPull = false
    ) => {
      try {
        const res = await marketplaceApi.list({
          type: targetTab,
          q: queryText || undefined,
        });
        setListings(res.listings);
        setSellerProfile(res.sellerProfile);
        const cacheKey = `marketplace:${targetTab}:${queryText.toLowerCase()}`;
        setCached<MarketplaceCachePayload>(cacheKey, {
          listings: res.listings,
          sellerProfile: res.sellerProfile,
        });
        for (const item of res.listings) {
          setCached(`marketplace:detail:${item.slug}`, item);
        }
        if (isPull) triggerHaptic(6);
      } catch {
        if (isPull) showToast("Could not refresh marketplace.");
      } finally {
        setLoading(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    let active = true;
    const cacheKey = `marketplace:${tab}:${debouncedQuery.toLowerCase()}`;
    (async () => {
      const cached = getCached<MarketplaceCachePayload>(cacheKey);
      if (active && cached) {
        setListings(cached.listings);
        setSellerProfile(cached.sellerProfile);
        setLoading(false);
      } else if (active) {
        setLoading(true);
      }
      await loadMarketplace(tab, debouncedQuery, false);
    })();
    return () => {
      active = false;
    };
  }, [tab, debouncedQuery, loadMarketplace]);

  const handleSwitchTab = (nextTab: ListingType) => {
    if (nextTab === tab) return;
    triggerHaptic(6);
    setTab(nextTab);
  };

  const handleSellClick = () => {
    triggerHaptic(8);
    if (sellerProfile?.status === "approved") {
      router.push("/marketplace/new");
    } else if (sellerProfile?.status === "pending") {
      router.push("/marketplace/seller/pending");
    } else {
      router.push("/marketplace/seller");
    }
  };

  const toggleSearch = () => {
    triggerHaptic(6);
    if (searchOpen) {
      setSearchOpen(false);
      setSearchInput("");
      setDebouncedQuery("");
    } else {
      setSearchOpen(true);
      window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 60);
    }
  };

  return (
    <PhaseGate minPhase={11} title="Marketplace">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/home"
      >
        <PageTopBar title="Marketplace" backHref="/home" showHome />

        <PullToRefresh
          onRefresh={() => loadMarketplace(tab, debouncedQuery, true)}
          scrollKey={`marketplace:${tab}`}
          className="bg-white"
        >
          <div className="px-6 pt-3 pb-6">
            {/* Heading */}
            <FadeUp delay={0.02}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[22px] font-extrabold leading-[1.2] tracking-[-0.44px] text-[#071a52]">
                  Buy from verified sellers.
                </h2>
                <button
                  type="button"
                  onClick={toggleSearch}
                  aria-label={searchOpen ? "Close search" : "Search marketplace"}
                  className={cn(
                    "native-press flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors",
                    searchOpen
                      ? "bg-[#eaf0fd] text-[#0a47c2]"
                      : "text-[#5b6472] hover:bg-[#f4f6fb]"
                  )}
                >
                  {searchOpen ? (
                    <X className="size-[16px]" />
                  ) : (
                    <Search className="size-[17px]" />
                  )}
                </button>
              </div>
            </FadeUp>

            {/* Expandable search bar */}
            <AnimatePresence initial={false}>
              {searchOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0, marginTop: 0 }}
                  animate={{ opacity: 1, height: "auto", marginTop: 12 }}
                  exit={{ opacity: 0, height: 0, marginTop: 0 }}
                  transition={{ duration: 0.22, ease: STANDARD_EASE }}
                  className="overflow-hidden"
                >
                  <div className="flex h-[44px] items-center gap-2 rounded-[14px] bg-[#f4f6fb] px-3.5">
                    <Search className="size-[16px] shrink-0 text-[#5b6472]" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder={
                        tab === "item"
                          ? "Search items..."
                          : "Search lodges..."
                      }
                      className="w-full bg-transparent text-[13px] font-semibold text-[#111111] placeholder:text-[#5b6472] outline-none"
                    />
                    {searchInput.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSearchInput("")}
                        aria-label="Clear search"
                        className="text-[#5b6472]"
                      >
                        <X className="size-[15px]" />
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Segmented Control */}
            <FadeUp delay={0.05} className="mt-[18px]">
              <div
                role="tablist"
                aria-label="Marketplace category"
                className="relative grid h-[46px] w-full grid-cols-2 rounded-[14px] bg-[#f4f6fb] p-[4px]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "item"}
                  onClick={() => handleSwitchTab("item")}
                  className={cn(
                    "relative z-10 flex h-[38px] cursor-pointer items-center justify-center rounded-[11px] text-[13px] font-bold transition-colors",
                    tab === "item" ? "text-white" : "text-[#5b6472]"
                  )}
                >
                  {tab === "item" && (
                    <motion.span
                      layoutId="marketplace-segment-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 -z-10 rounded-[11px] bg-[#071a52]"
                    />
                  )}
                  Items
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={tab === "accommodation"}
                  onClick={() => handleSwitchTab("accommodation")}
                  className={cn(
                    "relative z-10 flex h-[38px] cursor-pointer items-center justify-center rounded-[11px] text-[13px] font-bold transition-colors",
                    tab === "accommodation" ? "text-white" : "text-[#5b6472]"
                  )}
                >
                  {tab === "accommodation" && (
                    <motion.span
                      layoutId="marketplace-segment-pill"
                      transition={SPRING_SNAPPY}
                      className="absolute inset-0 -z-10 rounded-[11px] bg-[#071a52]"
                    />
                  )}
                  Accommodation
                </button>
              </div>
            </FadeUp>

            {/* Listings Content */}
            {loading && listings.length === 0 ? (
              tab === "item" ? (
                <div className="mt-[22px] grid grid-cols-2 gap-x-[12px] gap-y-[18px]">
                  {[0, 1, 2, 3].map((idx) => (
                    <div key={idx} className="animate-pulse">
                      <div className="h-[154px] w-full rounded-[20px] bg-[#f4f6fb]" />
                      <div className="mt-[10px] h-[14px] w-4/5 rounded bg-[#f4f6fb]" />
                      <div className="mt-[6px] h-[18px] w-1/2 rounded bg-[#eaf0fd]" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="mt-[22px] flex flex-col gap-[16px]">
                  {[0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="h-[246px] animate-pulse overflow-hidden rounded-[24px] border border-[#e6e9f0] bg-white"
                    >
                      <div className="h-[152px] w-full bg-[#f4f6fb]" />
                      <div className="p-4">
                        <div className="h-[16px] w-2/3 rounded bg-[#f4f6fb]" />
                        <div className="mt-2 h-[12px] w-1/2 rounded bg-[#f4f6fb]" />
                        <div className="mt-3 h-[16px] w-1/3 rounded bg-[#eaf0fd]" />
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : listings.length === 0 ? (
              <div className="mt-10 rounded-[20px] bg-[#f4f6fb] px-5 py-8 text-center">
                <p className="text-[14px] font-bold text-[#071a52]">
                  No listings found
                </p>
                {debouncedQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setDebouncedQuery("");
                    }}
                    className="mt-3 text-[13px] font-bold text-[#0a47c2]"
                  >
                    Clear search
                  </button>
                )}
              </div>
            ) : tab === "item" ? (
              <div className="mt-[22px] grid grid-cols-2 gap-x-[12px] gap-y-[16px]">
                {listings.map((item, idx) => (
                  <FadeUp key={item.id} delay={0.04 + idx * 0.03}>
                    <Link
                      href={`/marketplace/items/${item.slug}`}
                      onClick={() => triggerHaptic(6)}
                      className="native-press block"
                    >
                      <div className="relative h-[154px] w-full overflow-hidden rounded-[20px] bg-[#f4f6fb]">
                        <Image
                          src={item.imageUrl}
                          alt={item.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                      <p className="mt-[10px] truncate text-[12px] font-semibold leading-normal text-[#111111]">
                        {item.title}
                      </p>
                      <p className="mt-[3px] text-[16px] font-extrabold leading-normal text-[#071a52]">
                        {formatMarketplacePrice(item.priceKobo, item.pricePeriod)}
                      </p>
                    </Link>
                  </FadeUp>
                ))}
              </div>
            ) : (
              <div className="mt-[22px] flex flex-col gap-[16px]">
                {listings.map((lodge, idx) => (
                  <FadeUp key={lodge.id} delay={0.04 + idx * 0.04}>
                    <Link
                      href={`/marketplace/lodges/${lodge.slug}`}
                      onClick={() => triggerHaptic(6)}
                      className="native-press block overflow-hidden rounded-[24px] border border-[#e6e9f0] bg-white"
                    >
                      <div className="relative h-[152px] w-full overflow-hidden bg-[#f4f6fb]">
                        <Image
                          src={lodge.imageUrl}
                          alt={lodge.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </div>
                      <div className="px-[17px] pt-[12px] pb-[15px]">
                        <p className="truncate text-[15px] font-bold leading-normal text-[#111111]">
                          {lodge.title}
                        </p>
                        {lodge.location && (
                          <p className="mt-[4px] truncate text-[12px] font-normal leading-normal text-[#5b6472]">
                            {lodge.location}
                          </p>
                        )}
                        <p className="mt-[8px] text-[15px] font-extrabold leading-normal text-[#0a47c2]">
                          {formatMarketplacePrice(
                            lodge.priceKobo,
                            lodge.pricePeriod ?? "year"
                          )}
                        </p>
                      </div>
                    </Link>
                  </FadeUp>
                ))}
              </div>
            )}
          </div>
        </PullToRefresh>

        {/* Bottom Primary CTA on Items screen (Figma 38) */}
        {tab === "item" && (
          <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-2 pb-6">
            <button
              type="button"
              onClick={handleSellClick}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
            >
              Sell an item
            </button>
          </div>
        )}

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
