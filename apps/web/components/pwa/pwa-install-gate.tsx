"use client";

import {
  CheckCircle2,
  Compass,
  Download,
  MoreVertical,
  PlusSquare,
  Share,
  Smartphone,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useState, useSyncExternalStore } from "react";
import {
  SPRING_BOUNCY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import { type PwaPlatform, usePwaInstall } from "@/hooks/use-pwa-install";

const isDev = process.env.NODE_ENV === "development";
const DEV_BYPASS_KEY = "santp_dev_pwa_bypass";

const subscribeNoop = () => () => {};

function getForcedPreviewPlatform(): PwaPlatform | null {
  if (!isDev) return null;
  const param = new URLSearchParams(window.location.search).get("pwa-gate");
  if (param === "ios" || param === "android" || param === "desktop") {
    return param;
  }
  return null;
}

function getInitialDevBypass(): boolean {
  if (!isDev) return false;
  if (getForcedPreviewPlatform() !== null) return false;
  return window.sessionStorage.getItem(DEV_BYPASS_KEY) === "1";
}

export function PwaInstallGate() {
  const pwa = usePwaInstall();
  const [manualBypass, setManualBypass] = useState(false);

  const forcedPreview = useSyncExternalStore(
    subscribeNoop,
    getForcedPreviewPlatform,
    () => null
  );

  const storedBypass = useSyncExternalStore(
    subscribeNoop,
    getInitialDevBypass,
    () => false
  );

  if (!pwa.isHydrated) return null;

  const devBypassed = isDev && (manualBypass || storedBypass) && !forcedPreview;
  const shouldShow = forcedPreview !== null || (!pwa.isInstalled && !devBypassed);

  const effectivePlatform: PwaPlatform = forcedPreview ?? pwa.platform;
  const effectiveIOSSafari = forcedPreview === "ios" ? true : pwa.isIOSSafari;

  const handleDevBypass = () => {
    if (!isDev) return;
    window.sessionStorage.setItem(DEV_BYPASS_KEY, "1");
    setManualBypass(true);
  };

  const handleInstallClick = async () => {
    await pwa.promptInstall();
  };

  return (
    <AnimatePresence>
      {shouldShow && (
        <motion.div
          key="pwa-install-gate"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-gate-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25, ease: STANDARD_EASE }}
          className="pwa-safe-y pl-safe pr-safe fixed inset-0 z-50 flex flex-col items-center justify-between overflow-y-auto bg-[#071a52] px-5"
        >
          {/* Ambient glow circles */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 overflow-hidden"
          >
            <div className="animate-santp-ripple absolute -right-24 -top-24 size-[320px] rounded-full bg-[#0a47c2]/35 blur-3xl" />
            <div className="animate-santp-ripple absolute -bottom-24 -left-24 size-[280px] rounded-full bg-[#ff7a00]/15 blur-3xl" />
          </div>

          {/* Top brand header */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: STANDARD_EASE }}
            className="relative z-10 flex w-full max-w-[390px] flex-col items-center pt-4 text-center"
          >
            <motion.div
              initial={{ scale: 0.82, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={SPRING_BOUNCY}
              className="flex size-[96px] items-center justify-center rounded-[28px] bg-white shadow-[0_18px_40px_rgba(0,0,0,0.28)]"
            >
              <Image
                src="/assets/brand/santp-mark.svg"
                alt="SANTP EdTech Academy"
                width={72}
                height={72}
                unoptimized
                className="size-[72px]"
              />
            </motion.div>

            <span className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] text-[#ff7a00]">
              <Smartphone className="size-3.5" />
              App installation required
            </span>

            <h1
              id="pwa-gate-title"
              className="mt-3 text-[28px] font-extrabold leading-[1.16] tracking-[-0.7px] text-white"
            >
              Install SANTP to continue
            </h1>

            <p className="mt-2 max-w-[310px] text-[13px] font-normal leading-[1.5] text-[#b9c6ea]">
              SANTP EdTech Academy runs as a full-screen mobile app for instant
              access, offline support, and push updates.
            </p>
          </motion.div>

          {/* Bottom action card */}
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, delay: 0.1, ease: STANDARD_EASE }}
            className="relative z-10 mt-6 w-full max-w-[390px] rounded-[28px] bg-white p-6 text-[#111111] shadow-[0_24px_60px_rgba(0,0,0,0.3)]"
          >
            {pwa.installOutcome === "accepted" ? (
              <div className="flex flex-col items-center py-4 text-center">
                <div className="flex size-[64px] items-center justify-center rounded-full bg-[#e0f3e0] text-[#1c6b1c]">
                  <CheckCircle2 className="size-9" />
                </div>
                <h2 className="mt-4 text-[20px] font-extrabold text-[#071a52]">
                  Installing SANTP...
                </h2>
                <p className="mt-2 text-[13px] leading-relaxed text-[#5b6472]">
                  Once the icon appears on your Home Screen, open{" "}
                  <strong className="text-[#111111]">SANTP</strong> from there
                  to start learning.
                </p>
              </div>
            ) : pwa.canPromptInstall && effectivePlatform !== "ios" ? (
              /* Native Chromium Android / Desktop one-tap install */
              <div className="space-y-4">
                <div className="rounded-[18px] bg-[#f4f6fb] p-4">
                  <p className="text-[14px] font-bold text-[#071a52]">
                    Quick 1-tap install
                  </p>
                  <p className="mt-1 text-[12px] leading-relaxed text-[#5b6472]">
                    Add SANTP directly to your home screen — takes less than 2
                    seconds and uses almost zero storage.
                  </p>
                </div>

                {pwa.installOutcome === "dismissed" && (
                  <p className="rounded-[12px] bg-[#fff4e8] px-3.5 py-2.5 text-[12px] font-semibold text-[#b85600]">
                    Installation is required to use SANTP. Tap below and choose
                    &ldquo;Install&rdquo;.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  disabled={pwa.installOutcome === "prompting"}
                  className="flex h-[56px] w-full cursor-pointer items-center justify-center gap-2.5 rounded-[18px] bg-[#ff7a00] text-[15px] font-bold text-[#111111] shadow-[0_10px_24px_rgba(255,122,0,0.3)] transition-transform active:scale-[0.98] disabled:opacity-60"
                >
                  <Download className="size-5" />
                  {pwa.installOutcome === "prompting"
                    ? "Opening installer..."
                    : "Install SANTP App"}
                </button>
              </div>
            ) : effectivePlatform === "ios" ? (
              /* iOS Safari / Non-Safari guided mandatory steps */
              <div className="space-y-4">
                {!effectiveIOSSafari && (
                  <div className="flex items-start gap-2.5 rounded-[16px] bg-[#fff4e8] p-3.5 text-[#9c4600]">
                    <Compass className="mt-0.5 size-5 shrink-0" />
                    <p className="text-[12px] font-semibold leading-snug">
                      Open this link in <strong>Safari</strong> first to install
                      SANTP on your iPhone or iPad.
                    </p>
                  </div>
                )}

                <p className="text-[14px] font-extrabold text-[#071a52]">
                  Install on iPhone / iPad
                </p>

                <ol className="space-y-3">
                  <li className="flex items-center gap-3.5 rounded-[16px] bg-[#f4f6fb] p-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#eaf0fd] text-[#0a47c2]">
                      <Share className="size-4" />
                    </span>
                    <div className="text-[13px] leading-snug">
                      <p className="font-bold text-[#111111]">
                        1. Tap the Share button
                      </p>
                      <p className="text-[12px] text-[#5b6472]">
                        Located at the bottom toolbar in Safari
                      </p>
                    </div>
                  </li>

                  <li className="flex items-center gap-3.5 rounded-[16px] bg-[#f4f6fb] p-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#eaf0fd] text-[#0a47c2]">
                      <PlusSquare className="size-4" />
                    </span>
                    <div className="text-[13px] leading-snug">
                      <p className="font-bold text-[#111111]">
                        2. Tap &ldquo;Add to Home Screen&rdquo;
                      </p>
                      <p className="text-[12px] text-[#5b6472]">
                        Scroll down the share sheet and confirm &ldquo;Add&rdquo;
                      </p>
                    </div>
                  </li>

                  <li className="flex items-center gap-3.5 rounded-[16px] bg-[#f4f6fb] p-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#ff7a00]/15 text-[#c85e00]">
                      <Smartphone className="size-4" />
                    </span>
                    <div className="text-[13px] leading-snug">
                      <p className="font-bold text-[#111111]">
                        3. Open SANTP from Home Screen
                      </p>
                      <p className="text-[12px] text-[#5b6472]">
                        The app unlocks automatically once launched
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            ) : (
              /* Android fallback (Firefox/pre-prompt) & Desktop fallback */
              <div className="space-y-4">
                <p className="text-[14px] font-extrabold text-[#071a52]">
                  {effectivePlatform === "android"
                    ? "Install on Android"
                    : "Install SANTP App"}
                </p>

                <ol className="space-y-3">
                  <li className="flex items-center gap-3.5 rounded-[16px] bg-[#f4f6fb] p-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#eaf0fd] text-[#0a47c2]">
                      <MoreVertical className="size-4" />
                    </span>
                    <div className="text-[13px] leading-snug">
                      <p className="font-bold text-[#111111]">
                        {effectivePlatform === "android"
                          ? "1. Open browser menu (⋮)"
                          : "1. Click the install icon in your address bar"}
                      </p>
                      <p className="text-[12px] text-[#5b6472]">
                        {effectivePlatform === "android"
                          ? "Top-right corner of Chrome or your browser"
                          : "Or open Chrome / Edge menu → Cast, save, and share"}
                      </p>
                    </div>
                  </li>

                  <li className="flex items-center gap-3.5 rounded-[16px] bg-[#f4f6fb] p-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#eaf0fd] text-[#0a47c2]">
                      <Download className="size-4" />
                    </span>
                    <div className="text-[13px] leading-snug">
                      <p className="font-bold text-[#111111]">
                        2. Select &ldquo;Install app&rdquo; or &ldquo;Add to
                        Home screen&rdquo;
                      </p>
                      <p className="text-[12px] text-[#5b6472]">
                        Confirm installation when prompted
                      </p>
                    </div>
                  </li>

                  <li className="flex items-center gap-3.5 rounded-[16px] bg-[#f4f6fb] p-3.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-[12px] bg-[#ff7a00]/15 text-[#c85e00]">
                      <Smartphone className="size-4" />
                    </span>
                    <div className="text-[13px] leading-snug">
                      <p className="font-bold text-[#111111]">
                        3. Launch SANTP from your Home Screen
                      </p>
                      <p className="text-[12px] text-[#5b6472]">
                        Full academy experience unlocks automatically
                      </p>
                    </div>
                  </li>
                </ol>
              </div>
            )}

            {isDev && (
              <div className="mt-5 border-t border-[#e6e9f0] pt-4 text-center">
                <button
                  type="button"
                  onClick={handleDevBypass}
                  className="cursor-pointer text-[12px] font-semibold text-[#5b6472] underline decoration-dashed underline-offset-4 hover:text-[#071a52]"
                >
                  Dev mode: Preview app without installing
                </button>
              </div>
            )}
          </motion.div>

          <p className="relative z-10 mt-6 text-center text-[11px] font-medium text-[#b9c6ea]/80">
            SANTP EdTech Academy · Mobile-First PWA
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
