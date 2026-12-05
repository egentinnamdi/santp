"use client";

import { motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { SPRING_SNAPPY } from "@/components/motion/primitives";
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
  phase?: string;
  icon: string;
}> = [
  {
    key: "home",
    label: "Home",
    href: "/home",
    icon: "/assets/home/tab-home-active.svg",
  },
  {
    key: "learn",
    label: "Learn",
    phase: "Phase 3",
    icon: "/assets/home/tab-learn.svg",
  },
  {
    key: "news",
    label: "News",
    phase: "Phase 4",
    icon: "/assets/home/tab-news.svg",
  },
  {
    key: "pay",
    label: "Pay",
    phase: "Phase 6",
    icon: "/assets/home/tab-pay.svg",
  },
  {
    key: "profile",
    label: "Profile",
    icon: "/assets/home/tab-profile.svg",
  },
];

export function BottomTabBar({
  activeTab,
  onUpcomingTab,
  onProfileTap,
}: BottomTabBarProps) {
  return (
    <nav
      aria-label="Primary navigation"
      className="sticky bottom-0 z-30 w-full border-t border-[#e6e9f0] bg-white/95 backdrop-blur-md"
      style={{
        paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 14px)",
      }}
    >
      <div className="grid grid-cols-5 px-2">
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab;

          const content = (
            <div className="relative flex flex-col items-center pt-3.5 pb-1">
              {isActive && (
                <motion.span
                  layoutId="santp-tab-indicator"
                  transition={SPRING_SNAPPY}
                  className="absolute top-0 h-[4px] w-[28px] rounded-[2px] bg-[#ff7a00]"
                />
              )}
              <Image
                src={tab.icon}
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

          if (tab.href) {
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className="block transition-transform active:scale-95"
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
                if (tab.key === "profile" && onProfileTap) {
                  onProfileTap();
                } else if (onUpcomingTab && tab.phase) {
                  onUpcomingTab(tab.label, tab.phase);
                }
              }}
              className="block w-full cursor-pointer transition-transform active:scale-95"
            >
              {content}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
