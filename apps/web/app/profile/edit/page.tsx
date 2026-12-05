"use client";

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
import { ApiError, type AuthUser, profileApi } from "@/lib/api";
import { getCached, invalidateCache } from "@/lib/client-cache";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

async function compressSquareAvatar(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Invalid image"));
    el.src = dataUrl;
  });

  const size = 320;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return dataUrl;

  const minSide = Math.min(img.width, img.height);
  const sx = (img.width - minSide) / 2;
  const sy = (img.height - minSide) / 2;
  ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

  return canvas.toDataURL("image/jpeg", 0.82);
}

export default function EditProfilePage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [department, setDepartment] = useState("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarDirty, setAvatarDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      const cached = getCached<{ user: AuthUser }>("profile:overview");
      if (active && cached?.user) {
        setFullName(cached.user.fullName);
        setEmail(cached.user.email);
        setDepartment(cached.user.department ?? "");
        setAvatarUrl(cached.user.avatarUrl ?? null);
      }
      try {
        const res = await profileApi.getOverview();
        if (!active) return;
        setFullName(res.user.fullName);
        setEmail(res.user.email);
        setDepartment(res.user.department ?? "");
        setAvatarUrl(res.user.avatarUrl ?? null);
      } catch (err) {
        if (active && err instanceof ApiError && err.status === 401) {
          router.replace("/login");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [router]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressSquareAvatar(file);
      setAvatarUrl(compressed);
      setAvatarDirty(true);
      triggerHaptic(8);
    } catch {
      showToast("Could not load that image.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim() || saving) return;

    triggerHaptic(10);
    setSaving(true);
    try {
      await profileApi.updateProfile({
        fullName: fullName.trim(),
        department: department.trim() || null,
        ...(avatarDirty ? { avatarUrl } : {}),
      });
      invalidateCache("profile:overview");
      invalidateCache("home:feed");
      showToast("Profile saved.");
      window.setTimeout(() => {
        router.back();
      }, 650);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : "Could not save profile changes."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <PhaseGate minPhase={8} title="Edit Profile Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/profile/settings"
      >
        <PageTopBar
          title="Edit profile"
          backHref="/profile/settings"
          showHome
        />

        <form
          onSubmit={(e) => void handleSave(e)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-2">
            <FadeUp>
              {/* Navy Accent Banner + Overlapping Avatar + Camera Button */}
              <div className="relative">
                <div className="relative h-[100px] w-full overflow-hidden rounded-[22px]">
                  <Image
                    src="/assets/profile/edit-banner.svg"
                    alt=""
                    fill
                    unoptimized
                    className="object-cover"
                  />
                </div>

                <div className="-mt-[48px] flex justify-center">
                  <div className="relative">
                    <div className="relative flex size-[96px] items-center justify-center overflow-hidden rounded-full border-4 border-white bg-[#0a47c2] shadow-md">
                      {avatarUrl ? (
                        <Image
                          src={avatarUrl}
                          alt={fullName || "Profile"}
                          fill
                          unoptimized
                          className="object-cover"
                        />
                      ) : (
                        <span className="text-[28px] font-extrabold text-white">
                          {getInitials(fullName || "SA")}
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      aria-label="Change photo"
                      onClick={() => {
                        triggerHaptic(6);
                        fileInputRef.current?.click();
                      }}
                      className="native-press absolute bottom-0 right-0 flex size-[34px] cursor-pointer items-center justify-center rounded-full bg-[#ff7a00] shadow-md"
                    >
                      <Image
                        src="/assets/profile/icon-camera.svg"
                        alt=""
                        width={20}
                        height={20}
                        unoptimized
                        className="size-[20px]"
                      />
                    </button>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handlePhotoChange(e)}
                      className="hidden"
                    />
                  </div>
                </div>
              </div>

              <p className="mt-3 text-center text-[11px] font-normal text-[#5b6472]">
                Tap the camera to change your photo
              </p>

              {/* Fields */}
              <div className="mt-6 space-y-5">
                <div>
                  <label
                    htmlFor="profile-fullname"
                    className="block text-[12px] font-semibold text-[#111111]"
                  >
                    Full name
                  </label>
                  <div className="mt-2 flex h-[56px] items-center gap-3 rounded-[16px] bg-[#f4f6fb] px-4 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0a47c2]/25">
                    <Image
                      src="/assets/profile/field-user.svg"
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                    <input
                      id="profile-fullname"
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Full name"
                      className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#5b6472]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-email"
                    className="block text-[12px] font-semibold text-[#111111]"
                  >
                    Email
                  </label>
                  <div className="mt-2 flex h-[56px] items-center gap-3 rounded-[16px] bg-[#f4f6fb] px-4 opacity-80">
                    <Image
                      src="/assets/profile/field-mail.svg"
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                    <input
                      id="profile-email"
                      type="email"
                      readOnly
                      value={email}
                      className="h-full min-w-0 flex-1 cursor-default bg-transparent text-[14px] text-[#111111] outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="profile-dept"
                    className="block text-[12px] font-semibold text-[#111111]"
                  >
                    Department
                  </label>
                  <div className="mt-2 flex h-[56px] items-center gap-3 rounded-[16px] bg-[#f4f6fb] px-4 focus-within:bg-white focus-within:ring-2 focus-within:ring-[#0a47c2]/25">
                    <Image
                      src="/assets/profile/field-book.svg"
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px] shrink-0"
                    />
                    <input
                      id="profile-dept"
                      type="text"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      placeholder="Department"
                      className="h-full min-w-0 flex-1 bg-transparent text-[14px] text-[#111111] outline-none placeholder:text-[#5b6472]"
                    />
                  </div>
                </div>
              </div>
            </FadeUp>
          </div>

          {/* Fixed Bottom Save Button */}
          <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white/95 px-6 pt-3 backdrop-blur-md">
            <button
              type="submit"
              disabled={!fullName.trim() || saving}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-55"
            >
              {saving ? "Saving..." : "Save changes"}
            </button>
          </div>
        </form>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="edit-profile-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.2, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}
