"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface PageTopBarProps {
  title?: string;
  backHref?: string;
  showHome?: boolean;
  rightSlot?: React.ReactNode;
  bordered?: boolean;
  className?: string;
}

export function triggerHaptic(ms = 6) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore unsupported haptic environments
    }
  }
}

export function PageTopBar({
  title,
  backHref,
  showHome = true,
  rightSlot,
  bordered = false,
  className,
}: PageTopBarProps) {
  const router = useRouter();

  return (
    <header
      className={cn(
        "native-chrome pwa-safe-top z-30 flex shrink-0 items-center justify-between bg-white/95 px-6 pb-3 backdrop-blur-md",
        bordered && "border-b border-[#f0f2f7]",
        className
      )}
    >
      {backHref ? (
        <Link
          href={backHref}
          aria-label="Go back"
          onClick={() => triggerHaptic(6)}
          className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
        >
          <Image
            src="/assets/learn/icon-back.svg"
            alt=""
            width={24}
            height={24}
            unoptimized
            className="size-[24px]"
          />
        </Link>
      ) : (
        <button
          type="button"
          aria-label="Go back"
          onClick={() => {
            triggerHaptic(6);
            router.back();
          }}
          className="native-press flex size-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
        >
          <Image
            src="/assets/learn/icon-back.svg"
            alt=""
            width={24}
            height={24}
            unoptimized
            className="size-[24px]"
          />
        </button>
      )}

      <h1 className="truncate px-3 text-center text-[16px] font-bold text-[#111111]">
        {title ?? ""}
      </h1>

      {rightSlot ? (
        <div className="flex shrink-0 items-center">{rightSlot}</div>
      ) : showHome ? (
        <Link
          href="/home"
          aria-label="Home"
          onClick={() => triggerHaptic(6)}
          className="native-press flex size-[44px] shrink-0 items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white"
        >
          <Image
            src="/assets/learn/icon-home.svg"
            alt=""
            width={20}
            height={20}
            unoptimized
            className="size-[20px]"
          />
        </Link>
      ) : (
        <div className="size-[44px] shrink-0" aria-hidden="true" />
      )}
    </header>
  );
}
