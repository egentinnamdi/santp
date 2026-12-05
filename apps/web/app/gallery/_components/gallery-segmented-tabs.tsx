"use client";

import Link from "next/link";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { cn } from "@/lib/utils";

export type GallerySectionTab = "gallery" | "campaigns" | "adverts";

const TABS: Array<{ key: GallerySectionTab; label: string; href: string }> = [
  { key: "gallery", label: "Gallery", href: "/gallery" },
  { key: "campaigns", label: "Campaigns", href: "/gallery/campaigns" },
  { key: "adverts", label: "Adverts", href: "/gallery/advertise" },
];

export function GallerySegmentedTabs({
  active,
}: {
  active: GallerySectionTab;
}) {
  return (
    <nav
      aria-label="Gallery sections"
      className="grid h-[48px] w-full grid-cols-3 gap-[2px] rounded-[14px] bg-[#f4f6fb] p-[4px]"
    >
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        if (isActive) {
          return (
            <span
              key={tab.key}
              aria-current="page"
              className="flex h-[40px] items-center justify-center rounded-[11px] bg-[#071a52] text-[12px] font-bold text-white"
            >
              {tab.label}
            </span>
          );
        }
        return (
          <Link
            key={tab.key}
            href={tab.href}
            onClick={() => triggerHaptic(6)}
            className={cn(
              "native-press flex h-[40px] items-center justify-center rounded-[11px] text-[12px] font-bold text-[#5b6472] transition-colors"
            )}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
