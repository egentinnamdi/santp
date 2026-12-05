"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { STANDARD_EASE } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { galleryApi, type GalleryPhotoItem } from "@/lib/api-gallery";
import { getCached, setCached } from "@/lib/client-cache";

interface PhotoViewerPayload {
  photo: GalleryPhotoItem;
  prevId: string | null;
  nextId: string | null;
  index: number;
  total: number;
}

export default function PhotoViewerPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const photoId = typeof params?.id === "string" ? params.id : "";

  const [data, setData] = useState<PhotoViewerPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  const navigateToPhoto = useCallback(
    (targetId: string | null) => {
      if (!targetId) return;
      triggerHaptic(6);
      router.replace(`/gallery/photos/${encodeURIComponent(targetId)}`);
    },
    [router]
  );

  useEffect(() => {
    if (!photoId) return;
    let active = true;
    const cacheKey = `gallery:photo:${photoId}`;

    (async () => {
      const cached = getCached<PhotoViewerPayload>(cacheKey);
      if (active && cached) {
        setData(cached);
        setLoading(false);
      }
      try {
        const res = await galleryApi.getPhoto(photoId);
        if (!active) return;
        const payload: PhotoViewerPayload = {
          photo: res.photo,
          prevId: res.prevId,
          nextId: res.nextId,
          index: res.index,
          total: res.total,
        };
        setData(payload);
        setCached(cacheKey, payload);
        setError(null);
      } catch {
        if (!active) return;
        setError("Photo not found.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [photoId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" && data?.prevId) {
        navigateToPhoto(data.prevId);
      } else if (e.key === "ArrowRight" && data?.nextId) {
        navigateToPhoto(data.nextId);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [data?.prevId, data?.nextId, navigateToPhoto]);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = e.changedTouches[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = Math.abs(touch.clientY - start.y);
    if (Math.abs(dx) > 52 && dy < 60) {
      if (dx < 0 && data?.nextId) {
        navigateToPhoto(data.nextId);
      } else if (dx > 0 && data?.prevId) {
        navigateToPhoto(data.prevId);
      }
    }
  };

  return (
    <PhaseGate minPhase={15} title="Gallery Paused">
      <MobileShell
        surface="navy"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/gallery"
        className="!bg-[#111111] !text-white"
      >
        {/* Top bar matching Figma 85 Photo viewer */}
        <header className="native-chrome pwa-safe-top z-30 flex shrink-0 items-center justify-between bg-[#111111] px-6 pb-3">
          <Link
            href="/gallery"
            aria-label="Back to gallery"
            onClick={() => triggerHaptic(6)}
            className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
          >
            <Image
              src="/assets/gallery/icon-back.svg"
              alt=""
              width={24}
              height={24}
              unoptimized
              className="size-[24px]"
            />
          </Link>

          <h1 className="truncate px-3 text-center text-[16px] font-bold text-white">
            Photo
          </h1>

          <Link
            href="/home"
            aria-label="Home"
            onClick={() => triggerHaptic(6)}
            className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
          >
            <Image
              src="/assets/gallery/icon-home.svg"
              alt=""
              width={20}
              height={20}
              unoptimized
              className="size-[20px]"
            />
          </Link>
        </header>

        {/* Main viewer body */}
        <div className="flex min-h-0 flex-1 flex-col justify-center">
          {loading && !data ? (
            <div className="h-[440px] w-full animate-pulse bg-white/10" />
          ) : error && !data ? (
            <div className="px-6 text-center">
              <p className="text-[14px] text-white/75">{error}</p>
            </div>
          ) : data ? (
            <>
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className="relative h-[440px] w-full shrink-0 overflow-hidden bg-black"
              >
                <AnimatePresence mode="wait">
                  <motion.div
                    key={data.photo.id}
                    initial={{ opacity: 0.4, scale: 0.99 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0.4 }}
                    transition={{ duration: 0.22, ease: STANDARD_EASE }}
                    className="relative size-full"
                  >
                    <Image
                      src={data.photo.imageUrl}
                      alt={data.photo.title}
                      fill
                      unoptimized
                      priority
                      className="object-cover"
                    />
                  </motion.div>
                </AnimatePresence>

                {data.prevId && (
                  <button
                    type="button"
                    aria-label="Previous photo"
                    onClick={() => navigateToPhoto(data.prevId)}
                    className="native-press absolute left-3 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm"
                  >
                    <ChevronLeft className="size-5" />
                  </button>
                )}

                {data.nextId && (
                  <button
                    type="button"
                    aria-label="Next photo"
                    onClick={() => navigateToPhoto(data.nextId)}
                    className="native-press absolute right-3 top-1/2 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-sm"
                  >
                    <ChevronRight className="size-5" />
                  </button>
                )}
              </div>

              <div className="px-6 pt-7">
                <h2 className="text-[20px] font-extrabold leading-tight text-white">
                  {data.photo.title}
                </h2>
                <p className="mt-2 text-[12px] font-normal leading-relaxed text-white">
                  {data.photo.caption}
                </p>
              </div>
            </>
          ) : null}
        </div>

        {/* Fixed orange bottom button matching Figma 85 */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-[#111111] px-6 pb-2 pt-3">
          <Link
            href="/gallery"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111]"
          >
            Back to gallery
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}
