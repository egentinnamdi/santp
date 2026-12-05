"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { galleryApi, type GalleryPhotoItem } from "@/lib/api-gallery";
import { getCached, setCached } from "@/lib/client-cache";
import { GallerySegmentedTabs } from "./_components/gallery-segmented-tabs";

const CACHE_KEY = "gallery:photos";

export default function GalleryPage() {
  const [photos, setPhotos] = useState<GalleryPhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPhotos = useCallback(async (force = false) => {
    if (!force) {
      const cached = getCached<GalleryPhotoItem[]>(CACHE_KEY);
      if (cached && cached.length > 0) {
        setPhotos(cached);
        setLoading(false);
      }
    }
    try {
      const res = await galleryApi.listPhotos();
      setPhotos(res.photos);
      setCached(CACHE_KEY, res.photos);
      setError(null);
    } catch {
      setError("Could not load gallery photos right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<GalleryPhotoItem[]>(CACHE_KEY);
      if (active && cached && cached.length > 0) {
        setPhotos(cached);
        setLoading(false);
      }
      if (active) {
        await loadPhotos(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadPhotos]);

  const photo1 = photos[0];
  const photo2 = photos[1];
  const photo3 = photos[2];
  const rowTwoPhotos = photos.slice(3, 6);
  const rowThreePhotos = photos.slice(6, 8);
  const extraPhotos = photos.slice(8);

  return (
    <PhaseGate minPhase={15} title="Gallery Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/home"
      >
        <PageTopBar title="Gallery" backHref="/home" showHome />

        <div className="shrink-0 bg-white px-6 pb-3 pt-1">
          <GallerySegmentedTabs active="gallery" />
        </div>

        <PullToRefresh
          onRefresh={() => loadPhotos(true)}
          scrollKey="gallery:photos"
          className="px-6 pb-6 pt-3"
        >
          <FadeUp>
            <h2 className="text-[18px] font-extrabold text-[#071a52]">
              Moments from the academy
            </h2>

            {loading && photos.length === 0 ? (
              <div className="mt-4 space-y-[8px]">
                <div className="grid grid-cols-[minmax(0,224fr)_minmax(0,110fr)] gap-[8px]">
                  <div className="h-[224px] animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                  <div className="flex flex-col gap-[8px]">
                    <div className="h-[108px] animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                    <div className="h-[108px] animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-[8px]">
                  <div className="h-[120px] animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                  <div className="h-[120px] animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                  <div className="h-[120px] animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                </div>
                <div className="grid grid-cols-2 gap-[8px]">
                  <div className="h-[150px] animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                  <div className="h-[150px] animate-pulse rounded-[14px] bg-[#f4f6fb]" />
                </div>
              </div>
            ) : error && photos.length === 0 ? (
              <div className="mt-4 rounded-[18px] bg-[#f4f6fb] p-5 text-center">
                <p className="text-[13px] font-medium text-[#5b6472]">
                  {error}
                </p>
                <button
                  type="button"
                  onClick={() => void loadPhotos(true)}
                  className="native-press mt-3 cursor-pointer rounded-[12px] bg-[#0a47c2] px-4 py-2 text-[12px] font-bold text-white"
                >
                  Try again
                </button>
              </div>
            ) : (
              <div className="mt-4 space-y-[8px]">
                {/* Row 1: Large feature square + 2 stacked tiles */}
                {photo1 && (
                  <div className="grid grid-cols-[minmax(0,224fr)_minmax(0,110fr)] gap-[8px]">
                    <Link
                      href={`/gallery/photos/${encodeURIComponent(photo1.id)}`}
                      onClick={() => triggerHaptic(6)}
                      className="native-press relative block h-[224px] w-full overflow-hidden rounded-[14px] bg-[#f4f6fb]"
                    >
                      <Image
                        src={photo1.imageUrl}
                        alt={photo1.title}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </Link>
                    <div className="flex flex-col gap-[8px]">
                      {photo2 && (
                        <Link
                          href={`/gallery/photos/${encodeURIComponent(photo2.id)}`}
                          onClick={() => triggerHaptic(6)}
                          className="native-press relative block h-[108px] w-full overflow-hidden rounded-[14px] bg-[#f4f6fb]"
                        >
                          <Image
                            src={photo2.imageUrl}
                            alt={photo2.title}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </Link>
                      )}
                      {photo3 && (
                        <Link
                          href={`/gallery/photos/${encodeURIComponent(photo3.id)}`}
                          onClick={() => triggerHaptic(6)}
                          className="native-press relative block h-[108px] w-full overflow-hidden rounded-[14px] bg-[#f4f6fb]"
                        >
                          <Image
                            src={photo3.imageUrl}
                            alt={photo3.title}
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                {/* Row 2: 3 equal tiles */}
                {rowTwoPhotos.length > 0 && (
                  <div className="grid grid-cols-3 gap-[8px]">
                    {rowTwoPhotos.map((photo) => (
                      <Link
                        key={photo.id}
                        href={`/gallery/photos/${encodeURIComponent(photo.id)}`}
                        onClick={() => triggerHaptic(6)}
                        className="native-press relative block h-[120px] w-full overflow-hidden rounded-[14px] bg-[#f4f6fb]"
                      >
                        <Image
                          src={photo.imageUrl}
                          alt={photo.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </Link>
                    ))}
                  </div>
                )}

                {/* Row 3: 2 wide tiles */}
                {rowThreePhotos.length > 0 && (
                  <div className="grid grid-cols-2 gap-[8px]">
                    {rowThreePhotos.map((photo) => (
                      <Link
                        key={photo.id}
                        href={`/gallery/photos/${encodeURIComponent(photo.id)}`}
                        onClick={() => triggerHaptic(6)}
                        className="native-press relative block h-[150px] w-full overflow-hidden rounded-[14px] bg-[#f4f6fb]"
                      >
                        <Image
                          src={photo.imageUrl}
                          alt={photo.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </Link>
                    ))}
                  </div>
                )}

                {/* Any additional gallery photos beyond the initial 8 */}
                {extraPhotos.length > 0 && (
                  <div className="grid grid-cols-2 gap-[8px]">
                    {extraPhotos.map((photo) => (
                      <Link
                        key={photo.id}
                        href={`/gallery/photos/${encodeURIComponent(photo.id)}`}
                        onClick={() => triggerHaptic(6)}
                        className="native-press relative block h-[150px] w-full overflow-hidden rounded-[14px] bg-[#f4f6fb]"
                      >
                        <Image
                          src={photo.imageUrl}
                          alt={photo.title}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </FadeUp>
        </PullToRefresh>

        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white px-6 pb-2 pt-3">
          <Link
            href="/gallery/campaigns"
            onClick={() => triggerHaptic(8)}
            className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            See campaigns
          </Link>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}
