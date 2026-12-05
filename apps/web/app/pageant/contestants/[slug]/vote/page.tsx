"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import { FadeUp } from "@/components/motion/primitives";
import { PullToRefresh } from "@/components/native/pull-to-refresh";
import { PageTopBar, triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate } from "@/components/providers/phase-provider";
import {
  ApiError,
  DEFAULT_VOTE_BUNDLES,
  pageantApi,
  type PageantContestant,
  type PageantVoteBundle,
  type PageantVoteBundleSpec,
} from "@/lib/api-pageant";
import { getCached, invalidateCache, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

export default function VotePage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const slug = params?.slug ?? "";

  const [contestant, setContestant] = useState<PageantContestant | null>(null);
  const [bundles, setBundles] =
    useState<PageantVoteBundleSpec[]>(DEFAULT_VOTE_BUNDLES);
  const [freeVoteUsed, setFreeVoteUsed] = useState(false);
  const [selected, setSelected] = useState<PageantVoteBundle>("free");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);

  const loadData = useCallback(
    async (isPull = false) => {
      if (!slug) return;
      try {
        const res = await pageantApi.getContestant(slug);
        setContestant(res.contestant);
        if (res.bundles?.length) {
          setBundles(res.bundles);
        }
        setFreeVoteUsed(res.freeVoteUsed);
        if (res.freeVoteUsed) {
          setSelected((curr) => (curr === "free" ? "5" : curr));
        }
        setCached(`pageant:contestant:${slug}`, res.contestant);
        if (isPull) triggerHaptic(6);
      } catch {
        // Retain cached contestant if present
      } finally {
        setLoading(false);
      }
    },
    [slug]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!slug) return;
      const cached = getCached<PageantContestant>(
        `pageant:contestant:${slug}`
      );
      if (cached && active) {
        setContestant(cached);
        setLoading(false);
      }
      await loadData();
    })();
    return () => {
      active = false;
    };
  }, [slug, loadData]);

  const activeSpec =
    bundles.find((b) => b.bundle === selected) ?? DEFAULT_VOTE_BUNDLES[0];

  const handleSubmit = async () => {
    if (!slug || submitting) return;
    setError(null);
    setRequiresAuth(false);
    setSubmitting(true);
    triggerHaptic(10);

    try {
      const res = await pageantApi.castVote(slug, selected);
      invalidateCache("pageant:");
      triggerHaptic(14);

      const voteType = selected === "free" ? "free" : "paid";
      const query = new URLSearchParams({
        type: voteType,
        name: res.contestant.displayName,
        category: res.contestant.category,
        votes: String(res.vote.votesCount),
      });
      router.replace(`/pageant/voted?${query.toString()}`);
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 401) {
          setRequiresAuth(true);
          setError("Please sign in to cast your vote.");
        } else if (err.status === 409) {
          setFreeVoteUsed(true);
          setSelected("5");
          setError(err.message);
        } else {
          setError(err.message);
        }
      } else {
        setError("Could not submit your vote. Please try again.");
      }
      setSubmitting(false);
    }
  };

  return (
    <PhaseGate minPhase={10} title="Vote">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref={`/pageant/contestants/${slug}`}
      >
        <PageTopBar
          title="Vote"
          backHref={`/pageant/contestants/${slug}`}
        />

        <PullToRefresh onRefresh={() => loadData(true)}>
          <div className="px-6 pb-6 pt-[12px]">
            {/* Contestant summary card */}
            {loading && !contestant ? (
              <div className="h-[92px] w-full animate-pulse rounded-[22px] bg-[#f4f6fb]" />
            ) : contestant ? (
              <FadeUp>
                <Link
                  href={`/pageant/contestants/${contestant.slug}`}
                  onClick={() => triggerHaptic(6)}
                  className="native-press flex h-[92px] items-center gap-[16px] rounded-[22px] bg-[#f4f6fb] px-[14px]"
                >
                  <div className="relative size-[64px] shrink-0 overflow-hidden rounded-[18px] bg-[#071a52]">
                    <Image
                      src={contestant.photoUrl}
                      alt={contestant.displayName}
                      fill
                      unoptimized
                      className="object-cover object-top"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[17px] font-bold leading-snug text-[#111111]">
                      {contestant.displayName}
                    </p>
                    <p className="mt-[4px] truncate text-[12px] font-normal text-[#5b6472]">
                      {contestant.category === "miss" ? "Miss" : "Mr"} ·
                      Contestant {contestant.contestantNumber}
                    </p>
                  </div>
                </Link>
              </FadeUp>
            ) : null}

            <h2 className="mt-[30px] text-[17px] font-bold text-[#111111]">
              Choose your votes
            </h2>

            <div
              role="radiogroup"
              aria-label="Choose your votes"
              className="mt-[14px] flex flex-col gap-[12px]"
            >
              {bundles.map((pack) => {
                const isSelected = selected === pack.bundle;
                const isFreeUsed = pack.bundle === "free" && freeVoteUsed;

                return (
                  <button
                    key={pack.bundle}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={isFreeUsed}
                    onClick={() => {
                      if (isFreeUsed) return;
                      triggerHaptic(6);
                      setError(null);
                      setSelected(pack.bundle);
                    }}
                    className={cn(
                      "native-press flex h-[74px] w-full cursor-pointer items-center justify-between rounded-[20px] px-[18px] text-left transition-colors",
                      isSelected
                        ? "border-2 border-[#0a47c2] bg-[#eaf0fd]"
                        : "border border-[#e6e9f0] bg-white",
                      isFreeUsed && "cursor-not-allowed opacity-50"
                    )}
                  >
                    <div className="flex items-center gap-[16px]">
                      <Image
                        src={
                          isSelected
                            ? "/assets/pageant/radio-selected.svg"
                            : "/assets/pageant/radio-unselected.svg"
                        }
                        alt=""
                        width={20}
                        height={20}
                        unoptimized
                        className="size-[20px] shrink-0"
                      />
                      <div>
                        <p className="text-[14px] font-bold leading-snug text-[#111111]">
                          {pack.label}
                        </p>
                        <p className="mt-[2px] text-[11px] font-normal text-[#5b6472]">
                          {isFreeUsed ? "Already used" : pack.sublabel}
                        </p>
                      </div>
                    </div>

                    <span className="text-right text-[16px] font-extrabold text-[#071a52]">
                      {pack.priceLabel}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-[26px] text-center text-[11px] font-medium text-[#5b6472]">
              Sample prices
            </p>

            {error && (
              <div className="mt-4 rounded-[16px] bg-[#fff1e3] px-4 py-3 text-center text-[12px] font-semibold text-[#a64f00]">
                <p>{error}</p>
                {requiresAuth && (
                  <Link
                    href="/login"
                    className="mt-2 inline-block text-[12px] font-bold text-[#0a47c2] underline"
                  >
                    Sign in
                  </Link>
                )}
              </div>
            )}
          </div>
        </PullToRefresh>

        <div className="shrink-0 bg-white px-6 pb-[calc(env(safe-area-inset-bottom,0px)+24px)] pt-3">
          <button
            type="button"
            disabled={submitting || !contestant}
            onClick={() => void handleSubmit()}
            className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[18px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
          >
            {submitting ? "Submitting..." : activeSpec.ctaLabel}
          </button>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}
