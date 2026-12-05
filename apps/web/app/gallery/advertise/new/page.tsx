"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  formatAdvertNaira,
  galleryApi,
  type AdvertPlacementItem,
} from "@/lib/api-gallery";
import {
  getCached,
  invalidateCache,
  setCached,
} from "@/lib/client-cache";

const PLACEMENTS_CACHE_KEY = "gallery:placements";

const FALLBACK_PLACEMENTS: AdvertPlacementItem[] = [
  {
    id: "fallback-home-banner",
    slug: "home-banner",
    label: "Home banner",
    description: "Top of Home · 7 days",
    amountKobo: 250000,
    durationDays: 7,
    sortOrder: 1,
  },
  {
    id: "fallback-news-feed-spot",
    slug: "news-feed-spot",
    label: "News feed spot",
    description: "Between stories · 7 days",
    amountKobo: 150000,
    durationDays: 7,
    sortOrder: 2,
  },
  {
    id: "fallback-campaign-boost",
    slug: "campaign-boost",
    label: "Campaign boost",
    description: "Pinned in Campaigns · 3 days",
    amountKobo: 100000,
    durationDays: 3,
    sortOrder: 3,
  },
];

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const maxWidth = 880;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function CreateAdvertForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPlacementSlug = searchParams.get("placement") ?? "home-banner";

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [placements, setPlacements] =
    useState<AdvertPlacementItem[]>(FALLBACK_PLACEMENTS);
  const [placementSlug, setPlacementSlug] =
    useState<string>(initialPlacementSlug);
  const [title, setTitle] = useState("");
  const [contact, setContact] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<AdvertPlacementItem[]>(PLACEMENTS_CACHE_KEY);
      if (active && cached && cached.length > 0) {
        setPlacements(cached);
        const match = cached.find((p) => p.slug === initialPlacementSlug);
        if (match) setPlacementSlug(match.slug);
      }
      try {
        const res = await galleryApi.listPlacements();
        if (!active || res.placements.length === 0) return;
        setPlacements(res.placements);
        setCached(PLACEMENTS_CACHE_KEY, res.placements);
        const match = res.placements.find(
          (p) => p.slug === initialPlacementSlug
        );
        if (match) {
          setPlacementSlug(match.slug);
        } else {
          setPlacementSlug(res.placements[0]!.slug);
        }
      } catch {
        // Keep fallback placements so the form remains usable
      }
    })();

    return () => {
      active = false;
    };
  }, [initialPlacementSlug]);

  const selectedPlacement = useMemo(
    () =>
      placements.find((p) => p.slug === placementSlug) ??
      placements[0] ??
      FALLBACK_PLACEMENTS[0]!,
    [placements, placementSlug]
  );

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageUrl(compressed);
      setError(null);
      triggerHaptic(8);
    } catch {
      setError("Could not process that image. Please try another photo.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    triggerHaptic(10);
    setError(null);

    if (title.trim().length < 3) {
      setError("Enter a headline (at least 3 characters).");
      return;
    }

    setSubmitting(true);
    try {
      await galleryApi.createAdvert({
        placementSlug: selectedPlacement.slug,
        title: title.trim(),
        description: selectedPlacement.description,
        targetUrl: contact.trim() ? contact.trim() : null,
        imageUrl,
      });
      invalidateCache("gallery:adverts:mine");
      router.replace("/gallery/advertise/submitted");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Please sign in first to submit an advert.");
        window.setTimeout(() => router.push("/login"), 1100);
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not submit your advert right now."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <MobileShell
      surface="white"
      fixedLayout
      bleedTop
      bleedBottom
      enableSwipeBack
      swipeBackHref="/gallery/advertise"
    >
      <PageTopBar title="Create advert" backHref="/gallery/advertise" showHome />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => void handleImagePick(e)}
        className="hidden"
      />

      <form
        id="create-advert-form"
        onSubmit={(e) => void handleSubmit(e)}
        className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-3"
      >
        <FadeUp className="space-y-4">
          {/* Dashed advert image upload box matching Figma 89 */}
          {imageUrl ? (
            <div className="relative h-[150px] w-full overflow-hidden rounded-[18px] border border-[#0a47c2] bg-[#f4f6fb]">
              <Image
                src={imageUrl}
                alt="Advert banner preview"
                fill
                unoptimized
                className="object-cover"
              />
              <button
                type="button"
                aria-label="Remove advert image"
                onClick={() => {
                  triggerHaptic(6);
                  setImageUrl(null);
                }}
                className="native-press absolute right-3 top-3 flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white"
              >
                <X className="size-4" />
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="native-press absolute bottom-3 right-3 cursor-pointer rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[#071a52]"
              >
                Change image
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                fileInputRef.current?.click();
              }}
              className="native-press flex h-[150px] w-full cursor-pointer items-center justify-center rounded-[18px] border border-dashed border-[#0a47c2] bg-[#f4f6fb]"
            >
              <span className="text-[13px] font-bold text-[#0a47c2]">
                Add advert image
              </span>
            </button>
          )}

          {/* Headline */}
          <div className="pt-1">
            <label
              htmlFor="advert-headline"
              className="block text-[12px] font-semibold text-[#111111]"
            >
              Headline
            </label>
            <input
              id="advert-headline"
              type="text"
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Print your project posters"
              className="mt-1.5 h-[52px] w-full rounded-[14px] bg-[#f4f6fb] px-4 text-[14px] text-[#111111] outline-none placeholder:text-[#5b6472] focus:ring-2 focus:ring-[#0a47c2]/25"
            />
          </div>

          {/* Package */}
          <div>
            <label
              htmlFor="advert-package"
              className="block text-[12px] font-semibold text-[#111111]"
            >
              Package
            </label>
            <select
              id="advert-package"
              value={selectedPlacement.slug}
              onChange={(e) => {
                triggerHaptic(6);
                setPlacementSlug(e.target.value);
              }}
              className="mt-1.5 h-[52px] w-full appearance-none rounded-[14px] bg-[#f4f6fb] px-4 text-[14px] text-[#111111] outline-none focus:ring-2 focus:ring-[#0a47c2]/25"
            >
              {placements.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.label} · {p.durationDays} days
                </option>
              ))}
            </select>
          </div>

          {/* Contact */}
          <div>
            <label
              htmlFor="advert-contact"
              className="block text-[12px] font-semibold text-[#111111]"
            >
              Contact
            </label>
            <input
              id="advert-contact"
              type="text"
              maxLength={200}
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              placeholder="Phone or chat"
              className="mt-1.5 h-[52px] w-full rounded-[14px] bg-[#f4f6fb] px-4 text-[14px] text-[#111111] outline-none placeholder:text-[#5b6472] focus:ring-2 focus:ring-[#0a47c2]/25"
            />
          </div>

          {/* Review Notice matching Figma 89 */}
          <div className="mt-1 flex min-h-[56px] items-center rounded-[14px] bg-[#fff1e3] px-4 py-3">
            <p className="text-[11px] font-bold text-[#7a3b00]">
              An admin reviews every advert before it appears.
            </p>
          </div>

          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: STANDARD_EASE }}
                className="rounded-[12px] bg-[#fdecec] px-3.5 py-2.5 text-[12px] font-semibold text-[#b42318]"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>
        </FadeUp>
      </form>

      {/* Fixed Submit CTA matching Figma 89 */}
      <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white px-6 pb-2 pt-3">
        <button
          type="submit"
          form="create-advert-form"
          disabled={submitting}
          className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
        >
          {submitting
            ? "Submitting..."
            : `Pay ${formatAdvertNaira(selectedPlacement.amountKobo)} and submit`}
        </button>
      </div>
    </MobileShell>
  );
}

export default function CreateAdvertPage() {
  return (
    <PhaseGate minPhase={15} title="Create Advert Paused">
      <Suspense fallback={null}>
        <CreateAdvertForm />
      </Suspense>
    </PhaseGate>
  );
}
