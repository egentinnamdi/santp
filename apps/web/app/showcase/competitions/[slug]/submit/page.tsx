"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  type CompetitionRecord,
  showcaseApi,
} from "@/lib/api-showcase";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const CATEGORIES = [
  "Robotics",
  "Clean energy",
  "Automation",
  "Software & AI",
  "UI design",
  "Hardware",
];

async function compressPhotoFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const src = typeof reader.result === "string" ? reader.result : "";
      const img = new window.Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const maxDim = 960;
        let width = img.naturalWidth || 800;
        let height = img.naturalHeight || 800;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height / width) * maxDim);
            width = maxDim;
          } else {
            width = Math.round((width / height) * maxDim);
            height = maxDim;
          }
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export default function SubmitCompetitionEntryPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params?.slug ?? "engineering-expo-26";

  const [competition, setCompetition] = useState<CompetitionRecord | null>(null);
  const [title, setTitle] = useState("Line follower robot");
  const [category, setCategory] = useState("Robotics");
  const [description, setDescription] = useState(
    "Follows a marked path using two sensors."
  );
  const [photos, setPhotos] = useState<Array<string | null>>([
    "/assets/showcase/cover-robot.png",
    null,
    null,
  ]);
  const [fileLabel, setFileLabel] = useState<string>("cover-robot.png");
  const [activeSlot, setActiveSlot] = useState<number>(1);
  const [focusedField, setFocusedField] = useState<"title" | "category" | "desc">(
    "title"
  );

  // Interactive 67 Work preview step/modal
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewPhotoIndex, setPreviewPhotoIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2800);
  }, []);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    (async () => {
      const cached = getCached<CompetitionRecord>(
        `showcase:competition:${slug}`
      );
      if (active && cached) {
        setCompetition(cached);
      }
      try {
        const res = await showcaseApi.getCompetition(slug);
        if (!active) return;
        setCompetition(res.competition);
        setCached(`showcase:competition:${slug}`, res.competition);
      } catch {
        // Fallback smoothly
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const handlePhotoSlotClick = (index: number) => {
    triggerHaptic(6);
    const existing = photos[index];
    if (existing) {
      setPreviewPhotoIndex(index);
      setPreviewOpen(true);
    } else {
      setActiveSlot(index);
      fileInputRef.current?.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      const dataUrl = await compressPhotoFile(file);
      setPhotos((prev) => {
        const next = [...prev];
        next[activeSlot] = dataUrl;
        return next;
      });
      setFileLabel(file.name);
      triggerHaptic(8);
    } catch {
      showToast("Could not attach that photo.");
    }
  };

  const openPreviewBeforeSubmit = () => {
    const cleanTitle = title.trim();
    const cleanDesc = description.trim();
    if (cleanTitle.length < 3) {
      showToast("Enter a project title (at least 3 characters).");
      return;
    }
    if (cleanDesc.length < 8) {
      showToast("Add a short description of what your project does.");
      return;
    }
    triggerHaptic(8);
    const firstPhotoIdx = photos.findIndex((p) => Boolean(p));
    setPreviewPhotoIndex(firstPhotoIdx >= 0 ? firstPhotoIdx : 0);
    setPreviewOpen(true);
  };

  const handleFinalSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    triggerHaptic(10);

    const attachedPhotos = photos.filter((p): p is string => Boolean(p));
    const primaryImage = attachedPhotos[previewPhotoIndex] ?? attachedPhotos[0] ?? null;

    try {
      await showcaseApi.submitEntry(slug, {
        title: title.trim(),
        category,
        description: description.trim(),
        fileLabel,
        previewImageUrl: primaryImage,
        photos: attachedPhotos,
      });

      router.push(
        `/showcase/submitted?competition=${encodeURIComponent(competition?.title ?? "Engineering Expo ’26")}`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        showToast("Please sign in to submit an entry.");
        window.setTimeout(() => router.push("/login"), 900);
      } else if (err instanceof ApiError) {
        showToast(err.message);
      } else {
        showToast("Could not submit entry. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activePreviewImage =
    photos[previewPhotoIndex] ??
    photos.find((p) => Boolean(p)) ??
    "/assets/showcase/work-preview.png";
  const isDefaultWorkSprite =
    activePreviewImage === "/assets/showcase/work-preview.png";

  return (
    <PhaseGate minPhase={9} title="Competitions Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref={`/showcase/competitions/${encodeURIComponent(slug)}`}
      >
        <PageTopBar
          title="Your entry"
          backHref={`/showcase/competitions/${encodeURIComponent(slug)}`}
          showHome
        />

        <div className="native-scroll min-h-0 flex-1 px-6 pb-6 pt-4">
          <FadeUp>
            {/* Project Title */}
            <label
              htmlFor="entry-title"
              className="block text-[13px] font-bold leading-normal text-[#111111]"
            >
              Project title
            </label>
            <input
              id="entry-title"
              type="text"
              value={title}
              onFocus={() => setFocusedField("title")}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Line follower robot"
              maxLength={120}
              className={cn(
                "mt-[8px] h-[52px] w-full rounded-[16px] px-[14px] text-[14px] font-semibold leading-[1.52] text-[#111111] outline-none transition-colors placeholder:text-[#8c95a6]",
                focusedField === "title"
                  ? "border-2 border-[#0a47c2] bg-white"
                  : "border-2 border-transparent bg-[#f4f6fb]"
              )}
            />

            {/* Category */}
            <label
              htmlFor="entry-category"
              className="mt-[18px] block text-[13px] font-bold leading-normal text-[#111111]"
            >
              Category
            </label>
            <div
              className={cn(
                "relative mt-[8px] h-[52px] w-full rounded-[16px] transition-colors",
                focusedField === "category"
                  ? "border-2 border-[#0a47c2] bg-white"
                  : "border-2 border-transparent bg-[#f4f6fb]"
              )}
            >
              <select
                id="entry-category"
                value={category}
                onFocus={() => setFocusedField("category")}
                onChange={(e) => setCategory(e.target.value)}
                className="h-full w-full cursor-pointer appearance-none bg-transparent pl-[16px] pr-[44px] text-[14px] font-semibold leading-[1.52] text-[#111111] outline-none"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              <Image
                src="/assets/showcase/icon-down.svg"
                alt=""
                width={24}
                height={24}
                unoptimized
                className="pointer-events-none absolute right-[14px] top-1/2 size-[24px] -translate-y-1/2"
              />
            </div>

            {/* What does it do? */}
            <label
              htmlFor="entry-description"
              className="mt-[18px] block text-[13px] font-bold leading-normal text-[#111111]"
            >
              What does it do?
            </label>
            <textarea
              id="entry-description"
              value={description}
              onFocus={() => setFocusedField("desc")}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Follows a marked path using two sensors."
              maxLength={1500}
              className={cn(
                "mt-[8px] h-[104px] w-full resize-none rounded-[16px] p-[16px] text-[14px] font-semibold leading-[1.52] text-[#111111] outline-none transition-colors placeholder:text-[#8c95a6]",
                focusedField === "desc"
                  ? "border-2 border-[#0a47c2] bg-white"
                  : "border-2 border-transparent bg-[#f4f6fb]"
              )}
            />

            {/* Photos */}
            <p className="mt-[18px] text-[13px] font-bold leading-normal text-[#111111]">
              Photos
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleFileChange(e)}
              className="hidden"
            />
            <div className="mt-[8px] grid grid-cols-3 gap-[9px]">
              {photos.map((photo, index) =>
                photo ? (
                  <button
                    key={`slot-${index}`}
                    type="button"
                    aria-label={`Preview photo ${index + 1}`}
                    onClick={() => handlePhotoSlotClick(index)}
                    className="native-press relative h-[96px] w-full cursor-pointer overflow-hidden rounded-[18px] bg-[#1b1e23]"
                  >
                    <Image
                      src={photo}
                      alt=""
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  </button>
                ) : (
                  <button
                    key={`slot-${index}`}
                    type="button"
                    aria-label={`Add photo ${index + 1}`}
                    onClick={() => handlePhotoSlotClick(index)}
                    className="native-press flex h-[96px] w-full cursor-pointer items-center justify-center rounded-[18px] border border-dashed border-[#b9c3d9] bg-white"
                  >
                    <Image
                      src="/assets/showcase/icon-image.svg"
                      alt=""
                      width={28}
                      height={28}
                      unoptimized
                      className="size-[28px]"
                    />
                  </button>
                )
              )}
            </div>

            {/* Admin review note */}
            <div className="mt-[34px] flex h-[56px] w-full items-center rounded-[16px] bg-[#fff1e3] px-4">
              <p className="text-[11px] font-semibold leading-normal text-[#7a3a00]">
                An admin reviews every entry before it appears.
              </p>
            </div>
          </FadeUp>
        </div>

        {/* Bottom Primary CTA */}
        <div className="pwa-safe-bottom shrink-0 bg-white px-6 pb-6 pt-3">
          <button
            type="button"
            onClick={openPreviewBeforeSubmit}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white"
          >
            Submit entry
          </button>
        </div>

        {/* Interactive 67 Work Preview Modal / Step before Final Submit */}
        <AnimatePresence>
          {previewOpen && (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.28, ease: STANDARD_EASE }}
              className="absolute inset-0 z-40 flex flex-col bg-white"
            >
              {/* Top Bar matching Figma 67 Work preview */}
              <header className="native-chrome pwa-safe-top flex shrink-0 items-center justify-between bg-white px-6 pb-3 pt-3">
                <button
                  type="button"
                  aria-label="Back to edit"
                  onClick={() => {
                    triggerHaptic(6);
                    setPreviewOpen(false);
                  }}
                  className="native-press flex size-[44px] cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
                >
                  <Image
                    src="/assets/showcase/icon-back.svg"
                    alt=""
                    width={24}
                    height={24}
                    unoptimized
                    className="size-[24px]"
                  />
                </button>

                <h2 className="text-center text-[16px] font-bold text-[#111111]">
                  Recent work
                </h2>

                <Link
                  href="/home"
                  aria-label="Home"
                  onClick={() => triggerHaptic(6)}
                  className="native-press flex size-[44px] items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
                >
                  <Image
                    src="/assets/showcase/icon-home.svg"
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="size-[20px]"
                  />
                </Link>
              </header>

              {/* Preview Body */}
              <div className="native-scroll min-h-0 flex-1 px-6 pb-4 pt-3">
                <div className="relative h-[456px] w-full overflow-hidden rounded-[20px] bg-[#1b1e23]">
                  {isDefaultWorkSprite ? (
                    <Image
                      src={activePreviewImage}
                      alt={title.trim() || "Work preview"}
                      width={1026}
                      height={657}
                      unoptimized
                      className="pointer-events-none absolute left-0 top-[-21.61%] h-[144.09%] w-[300%] max-w-none"
                    />
                  ) : (
                    <Image
                      src={activePreviewImage}
                      alt={title.trim() || "Work preview"}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                  )}
                </div>

                <h3 className="mt-6 text-[24px] font-bold leading-normal text-[#071a52]">
                  {title.trim() || "Mobile app concept"}
                </h3>
                <p className="mt-[6px] text-[13px] font-normal leading-normal text-[#5b6472]">
                  {category} · {competition?.title ?? "Engineering Expo ’26"}
                </p>
              </div>

              {/* Final Submit Action */}
              <div className="pwa-safe-bottom shrink-0 bg-white px-6 pb-6 pt-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleFinalSubmit()}
                  className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
                >
                  {submitting ? "Submitting…" : "Submit entry"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 16 }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#071a52] px-4 py-2 text-[12px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}
