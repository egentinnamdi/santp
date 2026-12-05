"use client";

import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  compressImageFileToJpegDataUrl,
  marketplaceApi,
} from "@/lib/api-marketplace";
import { invalidateCache } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const SELLER_CATEGORIES = [
  "Electronics",
  "Books & study",
  "Appliances",
  "Fashion",
  "Accommodation",
  "Services",
];

type ActiveSheet = "address" | "categories" | null;

export default function BecomeSellerPage() {
  const router = useRouter();
  const idFileInputRef = useRef<HTMLInputElement>(null);

  const [idPhotoDataUrl, setIdPhotoDataUrl] = useState<string | null>(null);
  const [idFileName, setIdFileName] = useState<string | null>(null);
  const [businessName, setBusinessName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [activeSheet, setActiveSheet] = useState<ActiveSheet>(null);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  // Pre-hydrate if user already has a seller profile
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await marketplaceApi.list({ type: "item" });
        if (!active || !res.sellerProfile) return;
        if (res.sellerProfile.status === "pending") {
          router.replace("/marketplace/seller/pending");
          return;
        }
        if (res.sellerProfile.status === "approved") {
          router.replace("/marketplace/new");
          return;
        }
        if (res.sellerProfile.businessName) {
          setBusinessName(res.sellerProfile.businessName);
        }
        if (res.sellerProfile.phone) {
          setPhone(res.sellerProfile.phone);
        }
        if (res.sellerProfile.address) {
          setAddress(res.sellerProfile.address);
        }
        if (res.sellerProfile.category) {
          setSelectedCategories(
            res.sellerProfile.category
              .split(",")
              .map((c) => c.trim())
              .filter(Boolean)
          );
        }
      } catch {
        // Ignore silent preload failures
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const handleIdFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFileToJpegDataUrl(file, 960, 0.78);
      setIdPhotoDataUrl(compressed);
      setIdFileName(file.name);
      triggerHaptic(8);
      showToast("ID photo attached.");
    } catch {
      showToast("Could not read that photo. Try another image.");
    } finally {
      e.target.value = "";
    }
  };

  const toggleCategory = (cat: string) => {
    triggerHaptic(5);
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((item) => item !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async () => {
    triggerHaptic(8);
    if (!address.trim()) {
      setActiveSheet("address");
      showToast("Add your lodge or shop address first.");
      return;
    }
    if (selectedCategories.length === 0) {
      setActiveSheet("categories");
      showToast("Choose at least one category.");
      return;
    }

    setSubmitting(true);
    try {
      await marketplaceApi.applySeller({
        businessName: businessName.trim() || undefined,
        phone: phone.trim() || undefined,
        address: address.trim(),
        category: selectedCategories.join(", "),
        idDocumentUrl: idPhotoDataUrl,
      });
      invalidateCache("marketplace:");
      router.push("/marketplace/seller/pending");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        showToast("Please sign in to submit seller verification.");
        router.push("/login");
        return;
      }
      showToast(
        err instanceof Error
          ? err.message
          : "Could not submit verification right now."
      );
    } finally {
      setSubmitting(false);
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
        swipeBackHref="/marketplace"
      >
        <PageTopBar title="Seller check" backHref="/marketplace" showHome />

        <div className="native-scroll min-h-0 flex-1 px-6 pt-3 pb-6">
          <FadeUp delay={0.02}>
            <h2 className="text-[30px] font-extrabold leading-[1.2] tracking-[-0.6px] text-[#071a52]">
              <span className="block">Get verified</span>
              <span className="block">before you sell.</span>
            </h2>
            <p className="mt-[14px] text-[13px] font-normal leading-normal text-[#5b6472]">
              Buyers only see listings from verified sellers.
            </p>
          </FadeUp>

          {/* Hidden ID Photo Input */}
          <input
            ref={idFileInputRef}
            type="file"
            accept="image/*"
            onChange={handleIdFileChange}
            className="hidden"
          />

          {/* 3 Verification Requirement Rows (Figma 42) */}
          <div className="mt-[28px] flex flex-col gap-[14px]">
            {/* Row 1: Student or valid ID */}
            <FadeUp delay={0.05}>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  idFileInputRef.current?.click();
                }}
                className="native-press flex h-[82px] w-full cursor-pointer items-center justify-between rounded-[20px] border border-[#e6e9f0] bg-white px-[15px] text-left"
              >
                <div className="flex min-w-0 items-center gap-[14px]">
                  <div className="flex size-[46px] shrink-0 items-center justify-center rounded-[15px] bg-[#ff7a00]">
                    <Image
                      src="/assets/marketplace/icon-id.svg"
                      alt=""
                      width={24}
                      height={24}
                      unoptimized
                      className="size-[24px]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold leading-normal text-[#111111]">
                      Student or valid ID
                    </p>
                    <p className="mt-[3px] truncate text-[11px] font-normal leading-normal text-[#5b6472]">
                      {idFileName ? idFileName : "Upload a clear photo"}
                    </p>
                  </div>
                </div>
                {idPhotoDataUrl ? (
                  <span className="flex size-[24px] shrink-0 items-center justify-center rounded-full bg-[#e0f3e0] text-[#1c6b1c]">
                    <Check className="size-[14px] stroke-[2.6]" />
                  </span>
                ) : (
                  <Image
                    src="/assets/marketplace/icon-plus.svg"
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="size-[20px] shrink-0"
                  />
                )}
              </button>
            </FadeUp>

            {/* Row 2: Where you sell from */}
            <FadeUp delay={0.08}>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setActiveSheet("address");
                }}
                className="native-press flex h-[82px] w-full cursor-pointer items-center justify-between rounded-[20px] border border-[#e6e9f0] bg-white px-[15px] text-left"
              >
                <div className="flex min-w-0 items-center gap-[14px]">
                  <div className="flex size-[46px] shrink-0 items-center justify-center rounded-[15px] bg-[#eaf0fd]">
                    <Image
                      src="/assets/marketplace/icon-pin-blue.svg"
                      alt=""
                      width={24}
                      height={24}
                      unoptimized
                      className="size-[24px]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold leading-normal text-[#111111]">
                      Where you sell from
                    </p>
                    <p className="mt-[3px] truncate text-[11px] font-normal leading-normal text-[#5b6472]">
                      {address.trim() ? address.trim() : "Lodge or shop address"}
                    </p>
                  </div>
                </div>
                {address.trim() ? (
                  <span className="flex size-[24px] shrink-0 items-center justify-center rounded-full bg-[#e0f3e0] text-[#1c6b1c]">
                    <Check className="size-[14px] stroke-[2.6]" />
                  </span>
                ) : (
                  <Image
                    src="/assets/marketplace/icon-plus.svg"
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="size-[20px] shrink-0"
                  />
                )}
              </button>
            </FadeUp>

            {/* Row 3: What you sell */}
            <FadeUp delay={0.11}>
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setActiveSheet("categories");
                }}
                className="native-press flex h-[82px] w-full cursor-pointer items-center justify-between rounded-[20px] border border-[#e6e9f0] bg-white px-[15px] text-left"
              >
                <div className="flex min-w-0 items-center gap-[14px]">
                  <div className="flex size-[46px] shrink-0 items-center justify-center rounded-[15px] bg-[#eaf0fd]">
                    <Image
                      src="/assets/marketplace/icon-bag.svg"
                      alt=""
                      width={24}
                      height={24}
                      unoptimized
                      className="size-[24px]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-bold leading-normal text-[#111111]">
                      What you sell
                    </p>
                    <p className="mt-[3px] truncate text-[11px] font-normal leading-normal text-[#5b6472]">
                      {selectedCategories.length > 0
                        ? selectedCategories.join(", ")
                        : "Choose your categories"}
                    </p>
                  </div>
                </div>
                {selectedCategories.length > 0 ? (
                  <span className="flex size-[24px] shrink-0 items-center justify-center rounded-full bg-[#e0f3e0] text-[#1c6b1c]">
                    <Check className="size-[14px] stroke-[2.6]" />
                  </span>
                ) : (
                  <Image
                    src="/assets/marketplace/icon-plus.svg"
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="size-[20px] shrink-0"
                  />
                )}
              </button>
            </FadeUp>
          </div>
        </div>

        {/* Bottom Pinned Notice + CTA */}
        <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-2 pb-6">
          <p className="mb-[14px] text-center text-[11px] font-medium leading-normal text-[#5b6472]">
            A seller fee may apply.
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={handleSubmit}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit for verification"}
          </button>
        </div>

        {/* Address / Business Details Bottom Sheet */}
        <AnimatePresence>
          {activeSheet === "address" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveSheet(null)}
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
                  Where you sell from
                </p>

                <div className="mt-4 space-y-3">
                  <div>
                    <label className="text-[12px] font-bold text-[#111111]">
                      Lodge or shop address
                    </label>
                    <input
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="e.g. Odim Gate, Nsukka"
                      className="mt-1.5 h-[48px] w-full rounded-[14px] bg-[#f4f6fb] px-3.5 text-[14px] font-semibold text-[#111111] outline-none focus:ring-2 focus:ring-[#0a47c2]/25"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-bold text-[#111111]">
                      Shop or display name
                    </label>
                    <input
                      type="text"
                      value={businessName}
                      onChange={(e) => setBusinessName(e.target.value)}
                      placeholder="e.g. Emeka Gadgets"
                      className="mt-1.5 h-[48px] w-full rounded-[14px] bg-[#f4f6fb] px-3.5 text-[14px] font-semibold text-[#111111] outline-none focus:ring-2 focus:ring-[#0a47c2]/25"
                    />
                  </div>
                  <div>
                    <label className="text-[12px] font-bold text-[#111111]">
                      Phone number
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0803 000 0000"
                      className="mt-1.5 h-[48px] w-full rounded-[14px] bg-[#f4f6fb] px-3.5 text-[14px] font-semibold text-[#111111] outline-none focus:ring-2 focus:ring-[#0a47c2]/25"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setActiveSheet(null);
                  }}
                  className="mt-5 h-[48px] w-full cursor-pointer rounded-[14px] bg-[#0a47c2] text-[14px] font-bold text-white"
                >
                  Save address
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Categories Selector Bottom Sheet */}
        <AnimatePresence>
          {activeSheet === "categories" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveSheet(null)}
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
                  What you sell
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  {SELLER_CATEGORIES.map((cat) => {
                    const active = selectedCategories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleCategory(cat)}
                        className={cn(
                          "h-[40px] cursor-pointer rounded-[14px] border px-4 text-[13px] font-bold transition-colors",
                          active
                            ? "border-[#0a47c2] bg-[#0a47c2] text-white"
                            : "border-[#e6e9f0] bg-[#f4f6fb] text-[#111111]"
                        )}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setActiveSheet(null);
                  }}
                  className="mt-5 h-[48px] w-full cursor-pointer rounded-[14px] bg-[#0a47c2] text-[14px] font-bold text-white"
                >
                  Done
                </button>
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
