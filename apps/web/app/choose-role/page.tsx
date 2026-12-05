"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { BackButton } from "@/components/auth/nav-buttons";
import {
  FadeUp,
  SPRING_SNAPPY,
  StaggerItem,
  StaggerList,
} from "@/components/motion/primitives";
import { useRedirectIfAuthenticated } from "@/hooks/use-auth-redirect";
import { MEMBER_TYPE_META, type MemberType, setGuestMode } from "@/lib/api";
import { cn } from "@/lib/utils";

const MEMBER_OPTIONS: MemberType[] = ["within", "outside", "guest"];

export default function ChooseRolePage() {
  useRedirectIfAuthenticated();
  const router = useRouter();
  const [selected, setSelected] = useState<MemberType>("within");

  const handleContinue = () => {
    if (selected === "guest") {
      setGuestMode(true);
      router.push("/home");
      return;
    }

    setGuestMode(false);
    router.push(`/signup?type=${selected}`);
  };

  return (
    <MobileShell surface="white" className="justify-between px-6 pb-8 pt-6">
      <div>
        <BackButton href="/onboarding" />

        <FadeUp>
          <h1 className="mt-6 text-[31px] font-extrabold leading-[1.16] tracking-[-0.775px] text-[#071a52]">
            How are you
            <br />
            joining us?
          </h1>

          <p className="mt-3 text-[14px] font-normal text-[#5b6472]">
            This sets your tag and what you can do.
          </p>
        </FadeUp>

        <StaggerList
          delay={0.08}
          className="mt-7 space-y-4"
        >
          <div role="radiogroup" aria-label="Member type" className="space-y-4">
            {MEMBER_OPTIONS.map((type) => {
              const meta = MEMBER_TYPE_META[type];
              const isSelected = selected === type;

              return (
                <StaggerItem key={type}>
                  <motion.button
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    whileTap={{ scale: 0.985 }}
                    transition={SPRING_SNAPPY}
                    onClick={() => setSelected(type)}
                    className={cn(
                      "flex h-[100px] w-full cursor-pointer items-center justify-between rounded-[22px] px-[18px] text-left transition-colors",
                      isSelected
                        ? "border-2 border-[#0a47c2] bg-[#eaf0fd]"
                        : "border border-[#e6e9f0] bg-white hover:border-[#cdd4e2]"
                    )}
                  >
                    <div className="flex items-center gap-[18px]">
                      <div
                        className={cn(
                          "h-[52px] w-[8px] shrink-0 rounded-[4px]",
                          meta.barColor
                        )}
                      />
                      <div>
                        <p className="text-[17px] font-bold leading-snug text-[#111111]">
                          {meta.label}
                        </p>
                        <p className="mt-1 text-[12px] font-normal text-[#5b6472]">
                          {meta.subtitle}
                        </p>
                      </div>
                    </div>

                    <div
                      className={cn(
                        "flex size-[24px] shrink-0 items-center justify-center rounded-full transition-colors",
                        isSelected
                          ? "bg-[#0a47c2]"
                          : "border-[1.5px] border-[#c4ccdc] bg-white"
                      )}
                    >
                      <AnimatePresence>
                        {isSelected && (
                          <motion.span
                            key="check"
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0, opacity: 0 }}
                            transition={SPRING_SNAPPY}
                            className="flex items-center justify-center"
                          >
                            <Image
                              src="/assets/icons/check-sm-white.svg"
                              alt=""
                              width={16}
                              height={16}
                              unoptimized
                              className="size-[16px]"
                            />
                          </motion.span>
                        )}
                      </AnimatePresence>
                    </div>
                  </motion.button>
                </StaggerItem>
              );
            })}
          </div>
        </StaggerList>
      </div>

      <FadeUp delay={0.22} className="mt-8 space-y-4">
        <p className="text-center text-[12px] font-medium text-[#5b6472]">
          Member accounts stay pending until confirmed.
        </p>

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          transition={SPRING_SNAPPY}
          onClick={handleContinue}
          className="flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white"
        >
          Continue
        </motion.button>
      </FadeUp>
    </MobileShell>
  );
}
