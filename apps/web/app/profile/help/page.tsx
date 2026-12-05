"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp, STANDARD_EASE } from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import { ApiError, profileApi } from "@/lib/api";

export default function HelpAndSupportPage() {
  const router = useRouter();
  const [openingChat, setOpeningChat] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((curr) => (curr === message ? null : curr));
    }, 2600);
  }, []);

  const handleOpenAdminChat = async (prefill?: string) => {
    if (openingChat) return;
    triggerHaptic(8);
    setOpeningChat(true);
    try {
      const res = await profileApi.openSupportChat();
      if (res.isAdminSelf) {
        router.push("/chats");
        return;
      }
      const qs = prefill ? `?prefill=${encodeURIComponent(prefill)}` : "";
      router.push(`/chats/${res.slug}${qs}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        router.push("/login");
      } else {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not open support chat right now."
        );
      }
    } finally {
      setOpeningChat(false);
    }
  };

  return (
    <PhaseGate minPhase={8} title="Help Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/profile/settings"
      >
        <PageTopBar title="Help" backHref="/profile/settings" showHome />

        <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-2">
          <FadeUp>
            {/* Blue Hero Card */}
            <div className="relative h-[150px] overflow-hidden rounded-[22px] bg-[#0a47c2] px-5 pt-7">
              <Image
                src="/assets/profile/help-ring.svg"
                alt=""
                width={150}
                height={150}
                unoptimized
                className="pointer-events-none absolute -top-[30px] left-[250px] size-[150px]"
              />
              <h2 className="relative z-10 text-[26px] font-extrabold leading-[1.15] text-white">
                How can we
                <br />
                help you?
              </h2>
              <p className="relative z-10 mt-3 text-[12px] font-normal text-white">
                The academy team replies in the app.
              </p>
            </div>

            {/* Common topics */}
            <section className="mt-6">
              <h3 className="text-[16px] font-extrabold text-[#071a52]">
                Common topics
              </h3>

              <div className="mt-3 space-y-3">
                <button
                  type="button"
                  disabled={openingChat}
                  onClick={() => void handleOpenAdminChat()}
                  className="native-press flex h-[72px] w-full cursor-pointer items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-[13px] text-left disabled:opacity-60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#eaf0fd]">
                      <Image
                        src="/assets/profile/help-chat.svg"
                        alt=""
                        width={20}
                        height={20}
                        unoptimized
                        className="size-[20px]"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#111111]">
                        Chat with admin
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#5b6472]">
                        Ask anything
                      </p>
                    </div>
                  </div>
                  <span className="pr-2 text-[22px] leading-none text-[#5b6472]">
                    ›
                  </span>
                </button>

                <button
                  type="button"
                  disabled={openingChat}
                  onClick={() =>
                    void handleOpenAdminChat(
                      "Hi admin, I need help with a payment or receipt."
                    )
                  }
                  className="native-press flex h-[72px] w-full cursor-pointer items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-[13px] text-left disabled:opacity-60"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#fff1e3]">
                      <Image
                        src="/assets/profile/help-card.svg"
                        alt=""
                        width={20}
                        height={20}
                        unoptimized
                        className="size-[20px]"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#111111]">
                        Payments
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#5b6472]">
                        Receipts and failed payments
                      </p>
                    </div>
                  </div>
                  <span className="pr-2 text-[22px] leading-none text-[#5b6472]">
                    ›
                  </span>
                </button>

                <Link
                  href="/profile/edit"
                  prefetch
                  onPointerDown={() => router.prefetch("/profile/edit")}
                  onClick={() => triggerHaptic(6)}
                  className="native-press flex h-[72px] w-full items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-[13px]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#eaf0fd]">
                      <Image
                        src="/assets/profile/help-user.svg"
                        alt=""
                        width={20}
                        height={20}
                        unoptimized
                        className="size-[20px]"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#111111]">
                        My account
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#5b6472]">
                        Name, photo and password
                      </p>
                    </div>
                  </div>
                  <span className="pr-2 text-[22px] leading-none text-[#5b6472]">
                    ›
                  </span>
                </Link>

                <Link
                  href="/learn"
                  prefetch
                  onPointerDown={() => router.prefetch("/learn")}
                  onClick={() => triggerHaptic(6)}
                  className="native-press flex h-[72px] w-full items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-[13px]"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#eaf0fd]">
                      <Image
                        src="/assets/profile/help-book.svg"
                        alt=""
                        width={20}
                        height={20}
                        unoptimized
                        className="size-[20px]"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#111111]">
                        Trainings
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#5b6472]">
                        Lessons and certificates
                      </p>
                    </div>
                  </div>
                  <span className="pr-2 text-[22px] leading-none text-[#5b6472]">
                    ›
                  </span>
                </Link>
              </div>
            </section>
          </FadeUp>
        </div>

        {/* Fixed Bottom Message SANTP Admin */}
        <div className="native-chrome pwa-safe-bottom z-30 shrink-0 bg-white/95 px-6 pt-3 backdrop-blur-md">
          <button
            type="button"
            disabled={openingChat}
            onClick={() => void handleOpenAdminChat()}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
          >
            {openingChat ? "Opening chat..." : "Message SANTP Admin"}
          </button>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="help-toast"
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
