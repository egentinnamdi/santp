"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SPRING_SNAPPY } from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { usePhase } from "@/components/providers/phase-provider";
import { cn } from "@/lib/utils";

export type BottomTabKey = "home" | "learn" | "news" | "pay" | "profile";

interface BottomTabBarProps {
  activeTab: BottomTabKey;
  onUpcomingTab?: (label: string, phase: string) => void;
  onProfileTap?: () => void;
}

const TABS: Array<{
  key: BottomTabKey;
  label: string;
  href?: string;
  minPhase?: number;
  phaseLabel?: string;
  activeIcon: string;
  inactiveIcon: string;
}> = [
  {
    key: "home",
    label: "Home",
    href: "/home",
    minPhase: 2,
    phaseLabel: "Phase 2",
    activeIcon: "/assets/home/tab-home-active.svg",
    inactiveIcon: "/assets/learn/tab-home-inactive.svg",
  },
  {
    key: "learn",
    label: "Learn",
    href: "/learn",
    minPhase: 3,
    phaseLabel: "Phase 3",
    activeIcon: "/assets/learn/tab-learn-active.svg",
    inactiveIcon: "/assets/home/tab-learn.svg",
  },
  {
    key: "news",
    label: "News",
    href: "/news",
    minPhase: 4,
    phaseLabel: "Phase 4",
    activeIcon: "/assets/news/tab-news-active.svg",
    inactiveIcon: "/assets/home/tab-news.svg",
  },
  {
    key: "pay",
    label: "Pay",
    href: "/payments",
    minPhase: 7,
    phaseLabel: "Phase 7",
    activeIcon: "/assets/payments/tab-pay-active.svg",
    inactiveIcon: "/assets/home/tab-pay.svg",
  },
  {
    key: "profile",
    label: "Profile",
    href: "/profile",
    minPhase: 8,
    phaseLabel: "Phase 8",
    activeIcon: "/assets/profile/tab-profile-active.svg",
    inactiveIcon: "/assets/home/tab-profile.svg",
  },
];

export function BottomTabBar({
  activeTab,
  onUpcomingTab,
  onProfileTap,
}: BottomTabBarProps) {
  const router = useRouter();
  const { isPhaseEnabled } = usePhase();

  return (
    <nav
      aria-label="Primary navigation"
      className="native-chrome z-30 w-full shrink-0 border-t border-[#e6e9f0] bg-white/95 backdrop-blur-md"
      style={{
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 10px)",
      }}
    >
      <div className="grid grid-cols-5 px-2">
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab;
          const isLive =
            tab.href !== undefined &&
            (tab.minPhase === undefined || isPhaseEnabled(tab.minPhase));

          const content = (
            <div className="relative flex flex-col items-center pt-3 pb-1">
              {isActive && (
                <motion.span
                  layoutId="santp-tab-indicator"
                  transition={SPRING_SNAPPY}
                  className="absolute top-0 h-[4px] w-[28px] rounded-[2px] bg-[#ff7a00]"
                />
              )}
              <Image
                src={isActive ? tab.activeIcon : tab.inactiveIcon}
                alt=""
                width={22}
                height={22}
                unoptimized
                className="size-[22px]"
              />
              <span
                className={cn(
                  "mt-1.5 text-[11px] leading-none",
                  isActive
                    ? "font-bold text-[#0a47c2]"
                    : "font-medium text-[#8a93a5]"
                )}
              >
                {tab.label}
              </span>
            </div>
          );

          if (isLive && tab.href) {
            return (
              <Link
                key={tab.key}
                href={tab.href}
                prefetch
                onPointerDown={() => router.prefetch(tab.href!)}
                onClick={() => triggerHaptic(6)}
                className="native-press block"
              >
                {content}
              </Link>
            );
          }

          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                triggerHaptic(6);
                if (tab.key === "profile" && onProfileTap) {
                  onProfileTap();
                } else if (onUpcomingTab && tab.phaseLabel) {
                  onUpcomingTab(tab.label, tab.phaseLabel);
                }
              }}
              className="native-press block w-full cursor-pointer"
            >
              {content}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
