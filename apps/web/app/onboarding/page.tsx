"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  SPRING_BOUNCY,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import { useRedirectIfAuthenticated } from "@/hooks/use-auth-redirect";
import { markOnboardingSeen } from "@/lib/api";
import { cn } from "@/lib/utils";

interface SlideData {
  id: string;
  titleLines: [string, string];
  description: string;
  ctaLabel: string;
}

const SLIDES: SlideData[] = [
  {
    id: "learn",
    titleLines: ["Learn skills that", "get you hired."],
    description:
      "Free trainings, certificates, tutorial classes and a reading library in one place.",
    ctaLabel: "Next",
  },
  {
    id: "community",
    titleLines: ["Study better,", "together."],
    description:
      "Join study groups of 20, tutorial classes of 100, or ask for a personal tutor.",
    ctaLabel: "Next",
  },
  {
    id: "trust",
    titleLines: ["A campus space", "you can trust."],
    description:
      "News, members and sellers are all reviewed, so you know who you are dealing with.",
    ctaLabel: "Get started",
  },
];

const slideVariants = {
  enter: (direction: number) => ({
    x: direction >= 0 ? 40 : -40,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
    transition: { duration: 0.34, ease: STANDARD_EASE },
  },
  exit: (direction: number) => ({
    x: direction >= 0 ? -40 : 40,
    opacity: 0,
    transition: { duration: 0.22, ease: STANDARD_EASE },
  }),
};

function LearnArtwork() {
  const courses = [
    {
      title: "Web Development",
      lessons: "10 lessons",
      progressWidth: "30%",
      rotate: "-rotate-[5deg]",
      offset: "ml-1",
    },
    {
      title: "Product Design",
      lessons: "6 lessons",
      progressWidth: "70%",
      rotate: "rotate-[4deg]",
      offset: "ml-4",
    },
    {
      title: "Robotics Basics",
      lessons: "8 lessons",
      progressWidth: "50%",
      rotate: "-rotate-[2deg]",
      offset: "ml-1.5",
    },
  ];

  return (
    <div className="relative h-[430px] w-full overflow-hidden rounded-[32px] sm:h-[456px]">
      <Image
        src="/assets/onboarding/learn-bg.png"
        alt="Students learning in library"
        fill
        priority
        sizes="382px"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-[#071a52]/45" />

      {/* Orange checkmark badge */}
      <motion.div
        initial={{ scale: 0, rotate: -18 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ ...SPRING_BOUNCY, delay: 0.25 }}
        className="absolute right-[24px] top-[46px] z-20 flex size-[52px] items-center justify-center rounded-full bg-[#ff7a00] shadow-md"
      >
        <Image
          src="/assets/icons/check-dark.svg"
          alt=""
          width={24}
          height={24}
          unoptimized
          className="size-[24px]"
        />
      </motion.div>

      {/* Stacked tilted course progress cards */}
      <div className="relative z-10 flex h-full flex-col justify-center gap-4 px-7 pt-12">
        {courses.map((course, idx) => (
          <motion.div
            key={course.title}
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: 0.38,
              delay: 0.08 + idx * 0.08,
              ease: STANDARD_EASE,
            }}
            className={cn(
              "w-[262px] rounded-[20px] bg-white px-[18px] py-[16px] shadow-[0_16px_32px_rgba(7,26,82,0.28)] sm:w-[272px]",
              course.rotate,
              course.offset
            )}
          >
            <p className="text-[15px] font-bold leading-normal text-[#111111]">
              {course.title}
            </p>
            <p className="mt-1 text-[12px] font-normal text-[#5b6472]">
              {course.lessons}
            </p>
            <div className="mt-4 h-[6px] w-full overflow-hidden rounded-[3px] bg-[#e6e9f0]">
              <motion.div
                initial={{ width: "0%" }}
                animate={{ width: course.progressWidth }}
                transition={{
                  duration: 0.65,
                  delay: 0.24 + idx * 0.1,
                  ease: STANDARD_EASE,
                }}
                className="h-full rounded-[3px] bg-[#ff7a00]"
              />
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

function CommunityArtwork() {
  return (
    <div className="relative h-[430px] w-full overflow-hidden rounded-[32px] sm:h-[456px]">
      <Image
        src="/assets/onboarding/community-bg.png"
        alt="Students studying together"
        fill
        priority
        sizes="382px"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-[#071a52]/20" />

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.92 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ ...SPRING_BOUNCY, delay: 0.16 }}
        className="absolute bottom-4 left-4 flex h-[60px] items-center gap-3 rounded-[16px] bg-white px-4 shadow-md"
      >
        <span className="text-[40px] font-extrabold leading-none tracking-[-1.05px] text-[#071a52]">
          20
        </span>
        <span className="text-[11px] font-bold leading-tight text-[#5b6472]">
          study group
        </span>
      </motion.div>
    </div>
  );
}

function TrustArtwork() {
  const checks = [
    {
      title: "News post",
      subtitle: "Approved by an admin",
      dotBg: "bg-[#0a47c2]",
      icon: "/assets/icons/check-white.svg",
    },
    {
      title: "New member",
      subtitle: "Profile confirmed",
      dotBg: "bg-[#2e9e2e]",
      icon: "/assets/icons/check-white.svg",
    },
    {
      title: "Marketplace seller",
      subtitle: "Verified to sell",
      dotBg: "bg-[#ff7a00]",
      icon: "/assets/icons/check-dark.svg",
    },
  ];

  return (
    <div className="relative flex h-[430px] w-full flex-col justify-between overflow-hidden rounded-[32px] px-7 py-7 sm:h-[456px]">
      <Image
        src="/assets/onboarding/trust-bg.png"
        alt="Verified campus space"
        fill
        priority
        sizes="382px"
        className="object-cover"
      />
      <div className="absolute inset-0 bg-[#071a52]/72" />

      <motion.p
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.32, ease: STANDARD_EASE }}
        className="relative z-10 text-[22px] font-extrabold leading-[1.16] tracking-[-0.55px] text-white"
      >
        Checked before
        <br />
        it goes live.
      </motion.p>

      <div className="relative z-10 flex flex-col gap-5">
        <div
          aria-hidden="true"
          className="absolute bottom-8 left-[35px] top-8 w-[2px] bg-[#2b4091]"
        />

        {checks.map((item, idx) => (
          <motion.div
            key={item.title}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{
              duration: 0.34,
              delay: 0.1 + idx * 0.09,
              ease: STANDARD_EASE,
            }}
            className="relative flex h-[76px] items-center gap-4 rounded-[20px] bg-[#14286b] px-4"
          >
            <div
              className={cn(
                "flex size-[40px] shrink-0 items-center justify-center rounded-full",
                item.dotBg
              )}
            >
              <Image
                src={item.icon}
                alt=""
                width={22}
                height={22}
                unoptimized
                className="size-[22px]"
              />
            </div>
            <div className="min-w-0">
              <p className="text-[15px] font-bold leading-snug text-white">
                {item.title}
              </p>
              <p className="text-[12px] font-normal text-[#b9c6ea]">
                {item.subtitle}
              </p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  useRedirectIfAuthenticated();
  const router = useRouter();
  const [[activeIndex, direction], setSlideState] = useState<[number, number]>([
    0, 1,
  ]);
  const touchStartX = useRef<number | null>(null);

  const slide = SLIDES[activeIndex];

  const goToSlide = (nextIndex: number) => {
    setSlideState([nextIndex, nextIndex >= activeIndex ? 1 : -1]);
  };

  const handleNext = () => {
    if (activeIndex < SLIDES.length - 1) {
      goToSlide(activeIndex + 1);
    } else {
      markOnboardingSeen();
      router.push("/choose-role");
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;

    if (delta < -45 && activeIndex < SLIDES.length - 1) {
      goToSlide(activeIndex + 1);
    } else if (delta > 45 && activeIndex > 0) {
      goToSlide(activeIndex - 1);
    }
  };

  return (
    <MobileShell surface="white" className="justify-between px-6 pb-8 pt-6">
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="flex flex-1 flex-col"
      >
        <div className="flex justify-end">
          <Link
            href="/choose-role"
            onClick={() => markOnboardingSeen()}
            className="inline-flex h-9 items-center px-1 text-[14px] font-bold text-[#5b6472] transition-colors hover:text-[#071a52]"
          >
            Skip
          </Link>
        </div>

        <div className="mt-3 overflow-hidden rounded-[32px]">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={slide.id}
              custom={direction}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
            >
              {activeIndex === 0 && <LearnArtwork />}
              {activeIndex === 1 && <CommunityArtwork />}
              {activeIndex === 2 && <TrustArtwork />}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Pagination indicator dots */}
        <div
          className="mt-6 flex items-center gap-1.5"
          role="tablist"
          aria-label="Onboarding steps"
        >
          {SLIDES.map((s, index) => {
            const isActive = index === activeIndex;
            return (
              <motion.button
                key={s.id}
                layout
                transition={SPRING_SNAPPY}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Slide ${index + 1}`}
                onClick={() => goToSlide(index)}
                className={cn(
                  "h-[8px] cursor-pointer rounded-[4px]",
                  isActive ? "w-[28px] bg-[#ff7a00]" : "w-[8px] bg-[#d5dae6]"
                )}
              />
            );
          })}
        </div>

        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={`copy-${slide.id}`}
            custom={direction}
            variants={slideVariants}
            initial="enter"
            animate="center"
            exit="exit"
          >
            <h1 className="mt-5 text-[31px] font-extrabold leading-[1.16] tracking-[-0.775px] text-[#071a52]">
              {slide.titleLines[0]}
              <br />
              {slide.titleLines[1]}
            </h1>

            <p className="mt-3 max-w-[330px] text-[14px] font-normal leading-[1.45] text-[#5b6472]">
              {slide.description}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="mt-6">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          transition={SPRING_SNAPPY}
          onClick={handleNext}
          className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white"
        >
          {slide.ctaLabel}
        </motion.button>
      </div>
    </MobileShell>
  );
}
