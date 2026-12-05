"use client";

import { X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  FadeUp,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { ApiError, newsApi, type NewsCategory } from "@/lib/api";
import { cn } from "@/lib/utils";

const CATEGORIES: Array<{ key: NewsCategory; label: string }> = [
  { key: "academy", label: "Academy" },
  { key: "events", label: "Events" },
  { key: "christian", label: "Christian" },
];

const RECENT_CAMPUS_PHOTOS = [
  "/assets/home/news-exhibition.png",
  "/assets/news/thumb-study.png",
  "/assets/news/thumb-chaplaincy.png",
  "/assets/learn/course-hero.png",
  "/assets/learn/course-product-design.png",
  "/assets/home/news-study-groups.png",
];

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.onload = () => {
      const img = new window.Image();
      img.onerror = () => reject(new Error("Invalid image file"));
      img.onload = () => {
        const maxWidth = 840;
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

export default function CreatePostPage() {
  const router = useRouter();
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const [category, setCategory] = useState<NewsCategory>("academy");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [filePickerOpen, setFilePickerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file);
      setPhotoUrl(compressed);
      setFilePickerOpen(false);
      triggerHaptic(8);
    } catch {
      setError("Could not process that photo. Try another image.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    triggerHaptic(8);
    setError(null);

    if (title.trim().length < 4) {
      setError("Enter a headline (at least 4 characters).");
      return;
    }
    if (body.trim().length < 10) {
      setError("Add a few more details to your story.");
      return;
    }

    setSubmitting(true);
    try {
      await newsApi.createPost({
        category,
        title: title.trim(),
        body: body.trim(),
        thumbnailUrl: photoUrl,
      });
      router.replace("/news/submitted");
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setError("Please sign in first to submit a post.");
        window.setTimeout(() => router.push("/login"), 1200);
      } else {
        setError(
          err instanceof ApiError
            ? err.message
            : "Could not submit your post right now."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PhaseGate minPhase={4} title="News & Posts Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/news"
        className="relative"
      >
        <PageTopBar
          title="New post"
          backHref="/news"
          showHome={false}
          bordered
        />

        {/* Hidden native file inputs for Camera & Gallery */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFileChange(e)}
          className="hidden"
        />

        <form
          id="create-post-form"
          onSubmit={(e) => void handleSubmit(e)}
          className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-5"
        >
          <FadeUp className="space-y-5">
            {/* Category Pills */}
            <div>
              <p className="text-[13px] font-bold text-[#111111]">Category</p>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                {CATEGORIES.map((cat) => {
                  const active = category === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => {
                        triggerHaptic(6);
                        setCategory(cat.key);
                      }}
                      className={cn(
                        "native-press h-[38px] cursor-pointer rounded-[19px] text-[12px] font-bold transition-colors",
                        active
                          ? "bg-[#071a52] text-white"
                          : "bg-[#f4f6fb] text-[#5b6472]"
                      )}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Headline */}
            <div>
              <label
                htmlFor="post-headline"
                className="block text-[13px] font-bold text-[#111111]"
              >
                Headline
              </label>
              <input
                id="post-headline"
                type="text"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Robotics team seeks two members"
                className="mt-2 h-[56px] w-full rounded-[16px] border-2 border-[#0a47c2] bg-white px-4 text-[14px] font-semibold text-[#111111] outline-none placeholder:font-normal placeholder:text-[#8a93a5] focus:ring-2 focus:ring-[#0a47c2]/15"
              />
            </div>

            {/* Details */}
            <div>
              <label
                htmlFor="post-details"
                className="block text-[13px] font-bold text-[#111111]"
              >
                Details
              </label>
              <div className="relative mt-2">
                <textarea
                  id="post-details"
                  rows={5}
                  maxLength={500}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="We are building a line follower for the exhibition and need help with wiring and design."
                  className="w-full resize-none rounded-[16px] bg-[#f4f6fb] p-4 pb-8 text-[14px] leading-[1.55] text-[#333a46] outline-none placeholder:text-[#8a93a5] focus:bg-white focus:ring-2 focus:ring-[#0a47c2]/25"
                />
                <span className="pointer-events-none absolute bottom-3 right-4 text-[11px] font-medium text-[#5b6472]">
                  {body.length} / 500
                </span>
              </div>
            </div>

            {/* Add Photo Picker Trigger */}
            {photoUrl ? (
              <div className="relative h-[140px] w-full overflow-hidden rounded-[18px] border border-[#e6e9f0] bg-[#f4f6fb]">
                <Image
                  src={photoUrl}
                  alt="Selected cover"
                  fill
                  unoptimized
                  className="object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotoUrl(null)}
                  aria-label="Remove photo"
                  className="native-press absolute right-3 top-3 flex size-8 cursor-pointer items-center justify-center rounded-full bg-black/60 text-white"
                >
                  <X className="size-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setFilePickerOpen(true)}
                  className="native-press absolute bottom-3 right-3 cursor-pointer rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold text-[#071a52]"
                >
                  Change photo
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setFilePickerOpen(true);
                }}
                className="native-press flex h-[116px] w-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded-[18px] border border-dashed border-[#b9c3d9] bg-white"
              >
                <Image
                  src="/assets/news/icon-image-blue.svg"
                  alt=""
                  width={28}
                  height={28}
                  unoptimized
                  className="size-[28px]"
                />
                <span className="text-[13px] font-bold text-[#0a47c2]">
                  Add a photo
                </span>
              </button>
            )}

            {/* Admin Moderation Notice */}
            <div className="flex h-[56px] items-center gap-3 rounded-[16px] bg-[#fff1e3] px-4">
              <Image
                src="/assets/news/icon-clock-brown.svg"
                alt=""
                width={22}
                height={22}
                unoptimized
                className="size-[22px] shrink-0"
              />
              <p className="text-[11px] font-semibold text-[#7a3a00]">
                An admin approves posts before they go live.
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

        {/* Fixed Submit Dock */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 border-t border-[#f0f2f7] bg-white/95 px-6 pt-3 backdrop-blur-md">
          <button
            type="submit"
            form="create-post-form"
            disabled={submitting}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit for approval"}
          </button>
        </div>

        {/* 65 Add File Modal Sheet */}
        <AnimatePresence>
          {filePickerOpen && (
            <motion.div
              key="add-file-sheet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFilePickerOpen(false)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3"
            >
              <motion.div
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 60, opacity: 0 }}
                transition={SPRING_SNAPPY}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[406px] rounded-[28px] bg-white px-6 pb-6 pt-5 shadow-2xl"
                style={{
                  marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 4px)",
                }}
              >
                <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#e6e9f0]" />
                <h2 className="text-[22px] font-extrabold text-[#071a52]">
                  Add from
                </h2>

                <div className="mt-4 grid grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      cameraInputRef.current?.click();
                    }}
                    className="native-press flex h-[108px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[20px] bg-[#0a47c2] text-white"
                  >
                    <Image
                      src="/assets/news/icon-camera-white.svg"
                      alt=""
                      width={30}
                      height={30}
                      unoptimized
                      className="size-[30px]"
                    />
                    <span className="text-[13px] font-bold">Camera</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      galleryInputRef.current?.click();
                    }}
                    className="native-press flex h-[108px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[20px] bg-[#ff7a00] text-[#111111]"
                  >
                    <Image
                      src="/assets/news/icon-gallery-dark.svg"
                      alt=""
                      width={30}
                      height={30}
                      unoptimized
                      className="size-[30px]"
                    />
                    <span className="text-[13px] font-bold">Gallery</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic(6);
                      galleryInputRef.current?.click();
                    }}
                    className="native-press flex h-[108px] cursor-pointer flex-col items-center justify-center gap-3 rounded-[20px] bg-[#071a52] text-white"
                  >
                    <Image
                      src="/assets/news/icon-files-white.svg"
                      alt=""
                      width={30}
                      height={30}
                      unoptimized
                      className="size-[30px]"
                    />
                    <span className="text-[13px] font-bold">Files</span>
                  </button>
                </div>

                <p className="mt-6 text-[15px] font-extrabold text-[#071a52]">
                  Recent photos
                </p>

                <div className="mt-3 grid grid-cols-3 gap-2.5">
                  {RECENT_CAMPUS_PHOTOS.map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => {
                        triggerHaptic(8);
                        setPhotoUrl(src);
                        setFilePickerOpen(false);
                      }}
                      className="native-press relative aspect-square cursor-pointer overflow-hidden rounded-[14px] bg-[#f4f6fb]"
                    >
                      <Image
                        src={src}
                        alt="Campus photo option"
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setFilePickerOpen(false)}
                  className="native-press mt-5 flex h-[52px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
                >
                  Cancel
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}
