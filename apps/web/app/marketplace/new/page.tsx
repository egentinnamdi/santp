"use client";

import { Plus, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  compressImageFileToJpegDataUrl,
  marketplaceApi,
  parseNairaInputToKobo,
} from "@/lib/api-marketplace";
import { invalidateCache } from "@/lib/client-cache";

export default function NewListingPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [photos, setPhotos] = useState<string[]>([]);
  const [itemName, setItemName] = useState("");
  const [priceText, setPriceText] = useState("");
  const [condition, setCondition] = useState("Fairly used");
  const [publishing, setPublishing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const remaining = Math.max(0, 4 - photos.length);
    const toProcess = files.slice(0, remaining);

    try {
      const encoded: string[] = [];
      for (const file of toProcess) {
        const dataUrl = await compressImageFileToJpegDataUrl(file, 960, 0.78);
        encoded.push(dataUrl);
      }
      setPhotos((prev) => [...prev, ...encoded].slice(0, 4));
      triggerHaptic(8);
    } catch {
      showToast("Could not process one of the selected photos.");
    } finally {
      e.target.value = "";
    }
  };

  const removePhoto = (index: number) => {
    triggerHaptic(5);
    setPhotos((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    triggerHaptic(8);

    const trimmedName = itemName.trim();
    if (trimmedName.length < 2) {
      showToast("Enter an item name.");
      return;
    }

    const priceKobo = parseNairaInputToKobo(priceText);
    if (!priceKobo || priceKobo < 10_000) {
      showToast("Enter a valid price in Naira.");
      return;
    }

    setPublishing(true);
    try {
      const res = await marketplaceApi.createListing({
        listingType: "item",
        title: trimmedName,
        priceKobo,
        conditionLabel: condition.trim() || "Fairly used",
        imageUrl: photos[0] ?? null,
        galleryUrls: photos,
      });
      invalidateCache("marketplace:");
      router.push(`/marketplace/items/${res.listing.slug}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        showToast("Please sign in to publish a listing.");
        router.push("/login");
        return;
      }
      showToast(
        err instanceof Error ? err.message : "Could not publish listing."
      );
    } finally {
      setPublishing(false);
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
        <PageTopBar title="New listing" backHref="/marketplace" showHome />

        <form
          id="new-listing-form"
          onSubmit={handlePublish}
          className="native-scroll min-h-0 flex-1 px-6 pt-3 pb-6"
        >
          {/* Hidden multi-photo input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            onChange={handlePhotoSelect}
            className="hidden"
          />

          {/* Photo Picker Zone (Figma 44) */}
          <FadeUp delay={0.02}>
            {photos.length === 0 ? (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  fileInputRef.current?.click();
                }}
                className="native-press flex h-[150px] w-full cursor-pointer flex-col items-center justify-center gap-[16px] rounded-[22px] border border-dashed border-[#b9c3d9] bg-white"
              >
                <Image
                  src="/assets/marketplace/icon-image.svg"
                  alt=""
                  width={32}
                  height={32}
                  unoptimized
                  className="size-[32px]"
                />
                <span className="text-[13px] font-bold leading-normal text-[#0a47c2]">
                  Add up to 4 photos
                </span>
              </button>
            ) : (
              <div className="rounded-[22px] border border-dashed border-[#b9c3d9] bg-white p-3">
                <div className="grid grid-cols-4 gap-2">
                  {photos.map((src, idx) => (
                    <div
                      key={`${idx}-${src.slice(0, 24)}`}
                      className="relative aspect-square overflow-hidden rounded-[14px] bg-[#f4f6fb]"
                    >
                      <Image
                        src={src}
                        alt={`Listing photo ${idx + 1}`}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => removePhoto(idx)}
                        aria-label="Remove photo"
                        className="absolute top-1 right-1 flex size-[22px] cursor-pointer items-center justify-center rounded-full bg-[#071a52]/80 text-white"
                      >
                        <X className="size-[12px]" />
                      </button>
                    </div>
                  ))}
                  {photos.length < 4 && (
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        fileInputRef.current?.click();
                      }}
                      className="flex aspect-square cursor-pointer items-center justify-center rounded-[14px] bg-[#f4f6fb] text-[#0a47c2]"
                    >
                      <Plus className="size-[20px]" />
                    </button>
                  )}
                </div>
                <p className="mt-2 text-center text-[11px] font-bold text-[#0a47c2]">
                  {photos.length} of 4 photos added
                </p>
              </div>
            )}
          </FadeUp>

          {/* Form Fields (Figma 44) */}
          <FadeUp delay={0.05} className="mt-[24px]">
            <label
              htmlFor="listing-name"
              className="block text-[13px] font-bold leading-normal text-[#111111]"
            >
              Item name
            </label>
            <input
              id="listing-name"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Scientific calculator"
              maxLength={120}
              className="mt-[9px] h-[52px] w-full rounded-[16px] bg-[#f4f6fb] px-[16px] text-[14px] font-semibold text-[#111111] placeholder:text-[#5b6472]/70 outline-none focus:ring-2 focus:ring-[#0a47c2]/25"
            />
          </FadeUp>

          <FadeUp delay={0.08} className="mt-[15px]">
            <label
              htmlFor="listing-price"
              className="block text-[13px] font-bold leading-normal text-[#111111]"
            >
              Price
            </label>
            <input
              id="listing-price"
              type="text"
              inputMode="numeric"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              placeholder="₦7,500"
              className="mt-[9px] h-[52px] w-full rounded-[16px] bg-[#f4f6fb] px-[16px] text-[14px] font-semibold text-[#111111] placeholder:text-[#5b6472]/70 outline-none focus:ring-2 focus:ring-[#0a47c2]/25"
            />
          </FadeUp>

          <FadeUp delay={0.11} className="mt-[15px]">
            <label
              htmlFor="listing-condition"
              className="block text-[13px] font-bold leading-normal text-[#111111]"
            >
              Condition
            </label>
            <input
              id="listing-condition"
              type="text"
              list="marketplace-condition-options"
              value={condition}
              onChange={(e) => setCondition(e.target.value)}
              placeholder="Fairly used"
              maxLength={60}
              className="mt-[9px] h-[52px] w-full rounded-[16px] bg-[#f4f6fb] px-[16px] text-[14px] font-semibold text-[#111111] placeholder:text-[#5b6472]/70 outline-none focus:ring-2 focus:ring-[#0a47c2]/25"
            />
            <datalist id="marketplace-condition-options">
              <option value="Brand new" />
              <option value="Like new" />
              <option value="Fairly used" />
            </datalist>
          </FadeUp>
        </form>

        {/* Bottom Primary CTA */}
        <div className="pwa-safe-bottom shrink-0 bg-white px-6 pt-2 pb-6">
          <button
            type="submit"
            form="new-listing-form"
            disabled={publishing}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
          >
            {publishing ? "Publishing..." : "Publish listing"}
          </button>
        </div>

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
