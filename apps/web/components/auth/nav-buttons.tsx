"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

interface BackButtonProps {
  href?: string;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
}

export function BackButton({
  href,
  onClick,
  className,
  ariaLabel = "Go back",
}: BackButtonProps) {
  const router = useRouter();

  const sharedClasses = cn(
    "inline-flex size-[44px] shrink-0 items-center justify-center rounded-full border border-[#e6e9f0] bg-white transition-transform active:scale-95",
    className
  );

  const icon = (
    <Image
      src="/assets/icons/chevron-left.svg"
      alt=""
      width={24}
      height={24}
      unoptimized
      className="size-[24px]"
    />
  );

  if (href) {
    return (
      <Link href={href} aria-label={ariaLabel} className={sharedClasses}>
        {icon}
      </Link>
    );
  }

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      onClick={onClick ?? (() => router.back())}
      className={cn(sharedClasses, "cursor-pointer")}
    >
      {icon}
    </button>
  );
}

interface HomeButtonProps {
  href?: string;
  className?: string;
}

export function HomeButton({ href = "/", className }: HomeButtonProps) {
  return (
    <Link
      href={href}
      aria-label="Go to start"
      className={cn(
        "inline-flex size-[44px] shrink-0 items-center justify-center rounded-full border border-[#e6e9f0] bg-white transition-transform active:scale-95",
        className
      )}
    >
      <Image
        src="/assets/icons/home.svg"
        alt=""
        width={20}
        height={20}
        unoptimized
        className="size-[20px]"
      />
    </Link>
  );
}
