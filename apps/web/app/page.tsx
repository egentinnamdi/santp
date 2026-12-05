import Image from "next/image";
import Link from "next/link";
import { MobileShell } from "@/components/auth/mobile-shell";

export default function SplashPage() {
  return (
    <MobileShell surface="navy" className="justify-between px-6 pb-10 pt-16">
      <div className="flex flex-1 flex-col items-center justify-center pt-6">
        <div className="flex size-[160px] items-center justify-center rounded-[44px] bg-white shadow-[0_20px_48px_rgba(0,0,0,0.22)]">
          <Image
            src="/assets/brand/santp-mark.svg"
            alt="SANTP EdTech Academy"
            width={120}
            height={120}
            unoptimized
            className="size-[120px]"
          />
        </div>

        <h1 className="mt-10 text-center text-[46px] font-extrabold leading-[1.2] tracking-[-0.92px] text-white">
          SANTP
        </h1>
        <p className="mt-0.5 text-center text-[22px] font-bold leading-[1.2] tracking-[-0.44px] text-[#ff7a00]">
          EdTech Academy
        </p>
        <p className="mt-5 max-w-[300px] text-center text-[14px] font-medium leading-[1.45] text-[#b9c6ea]">
          Innovation · Learning
          <br />
          Development · Excellence
        </p>
      </div>

      <div className="mt-10 space-y-5">
        <Link
          href="/onboarding"
          className="flex h-[54px] w-full items-center justify-center rounded-[16px] bg-[#ff7a00] text-[15px] font-bold text-[#111111] transition-transform active:scale-[0.99]"
        >
          Get started
        </Link>

        <Link
          href="/login"
          className="block w-full py-1 text-center text-[14px] font-semibold text-white transition-opacity hover:opacity-85"
        >
          I already have an account
        </Link>
      </div>
    </MobileShell>
  );
}
