"use client";

import { X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  FadeUp,
  StaggerItem,
  StaggerList,
} from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate, usePhase } from "@/components/providers/phase-provider";
import {
  ApiError,
  chatsApi,
  formatRelativeTime,
  searchApi,
  type SearchResultItem,
  type SearchScope,
} from "@/lib/api";
import { setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const RECENT_STORAGE_KEY = "santp_recent_searches";
const DEFAULT_RECENT = ["Solar installation", "Study groups"];

const CHIPS: Array<{ key: SearchScope; label: string }> = [
  { key: "all", label: "All" },
  { key: "trainings", label: "Trainings" },
  { key: "news", label: "News" },
  { key: "people", label: "People" },
];

const subscribeNoop = () => () => {};

function loadRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return DEFAULT_RECENT;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_RECENT;
  } catch {
    return DEFAULT_RECENT;
  }
}

function saveRecentSearch(term: string): string[] {
  const clean = term.trim();
  if (!clean) return loadRecentSearches();
  const current = loadRecentSearches().filter(
    (item) => item.toLowerCase() !== clean.toLowerCase()
  );
  const next = [clean, ...current].slice(0, 5);
  try {
    window.localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  return next;
}

function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function SearchContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isPhaseEnabled } = usePhase();
  const phase3Live = isPhaseEnabled(3);
  const phase4Live = isPhaseEnabled(4);
  const phase6Live = isPhaseEnabled(6);
  const [openingPersonId, setOpeningPersonId] = useState<string | null>(null);
  const initialQuery = searchParams.get("q") ?? "";
  const rawType = searchParams.get("type");
  const initialScope: SearchScope =
    rawType === "trainings" || rawType === "news" || rawType === "people"
      ? rawType
      : "all";

  const [query, setQuery] = useState(initialQuery);
  const [scope, setScope] = useState<SearchScope>(initialScope);
  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [recentOverride, setRecentOverride] = useState<string[] | null>(null);

  const storedRecent = useSyncExternalStore(
    subscribeNoop,
    loadRecentSearches,
    () => DEFAULT_RECENT
  );
  const recentSearches = recentOverride ?? storedRecent;

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchApi.query(query, scope);
        if (active) {
          setResults(res.results);
        }
      } catch {
        if (active) setResults([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query, scope]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (query.trim()) {
      setRecentOverride(saveRecentSearch(query));
    }
  };

  const handleSelectRecent = (term: string) => {
    setQuery(term);
    setRecentOverride(saveRecentSearch(term));
  };

  return (
    <PhaseGate minPhase={2} title="Search Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom enableSwipeBack swipeBackHref="/home">
        <PageTopBar title="Search" backHref="/home" bordered />

        <div className="native-scroll pwa-safe-bottom min-h-0 flex-1 px-6 pb-8 pt-4">
          <form onSubmit={handleSubmit}>
        <label
          htmlFor="santp-search"
          className="block text-[12px] font-semibold text-[#111111]"
        >
          What are you looking for?
        </label>

        <div className="mt-2 flex h-[56px] w-full items-center gap-3 rounded-[16px] border-[1.5px] border-[#0a47c2] bg-white px-4">
          <Image
            src="/assets/search/search-blue.svg"
            alt=""
            width={20}
            height={20}
            unoptimized
            className="size-[20px] shrink-0"
          />
          <input
            id="santp-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="product design"
            className="h-full w-full bg-transparent text-[14px] font-normal text-[#111111] outline-none placeholder:text-[#5b6472]"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#f4f6fb] text-[#5b6472]"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
      </form>

      {/* Filter Chips */}
      <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-1">
        {CHIPS.map((chip) => {
          const isActive = chip.key === scope;
          return (
            <button
              key={chip.key}
              type="button"
              onClick={() => setScope(chip.key)}
              className={cn(
                "h-[34px] shrink-0 cursor-pointer rounded-full px-4 text-[12px] font-bold transition-colors",
                isActive
                  ? "bg-[#071a52] text-white"
                  : "bg-[#f4f6fb] text-[#5b6472] hover:text-[#111111]"
              )}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Results Count */}
      <p className="mt-5 text-[12px] font-bold text-[#5b6472]">
        {loading
          ? "Searching..."
          : `${results.length} ${results.length === 1 ? "result" : "results"}`}
      </p>

      {/* Results List */}
      {loading ? (
        <div className="mt-3 space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-[74px] animate-pulse rounded-[18px] bg-[#f4f6fb]"
            />
          ))}
        </div>
      ) : results.length === 0 ? (
        <FadeUp className="mt-4 rounded-[18px] bg-[#f4f6fb] p-5 text-center">
          <p className="text-[14px] font-bold text-[#071a52]">
            No matches found
          </p>
          <p className="mt-1 text-[12px] text-[#5b6472]">
            Try a different keyword or switch category filters.
          </p>
        </FadeUp>
      ) : (
        <StaggerList className="mt-3 space-y-3">
          {results.map((item) => {
            if (item.kind === "person") {
              const handlePersonTap = async () => {
                if (!phase6Live || openingPersonId) return;
                triggerHaptic(8);
                setOpeningPersonId(item.id);
                try {
                  const res = await chatsApi.openDirectChat(item.id);
                  setCached(
                    `chat:meta:${res.conversation.slug}`,
                    res.conversation
                  );
                  router.push(`/chats/${res.conversation.slug}`);
                } catch (err) {
                  if (err instanceof ApiError && err.status === 401) {
                    router.push("/login");
                  }
                } finally {
                  setOpeningPersonId(null);
                }
              };

              return (
                <StaggerItem key={`person-${item.id}`}>
                  <button
                    type="button"
                    disabled={!phase6Live || openingPersonId === item.id}
                    onClick={() => void handlePersonTap()}
                    className="native-press flex h-[72px] w-full cursor-pointer items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-3.5 text-left disabled:opacity-70"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex size-[44px] shrink-0 items-center justify-center rounded-full bg-[#eaf0fd] text-[13px] font-extrabold text-[#0a47c2]">
                        {getInitials(item.fullName)}
                      </div>
                      <div className="min-w-0">
                        <p className="truncate text-[14px] font-bold text-[#111111]">
                          {item.fullName}
                        </p>
                        <p className="truncate text-[12px] text-[#5b6472]">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 pl-2 text-[12px] font-bold text-[#0a47c2]">
                      {openingPersonId === item.id
                        ? "…"
                        : phase6Live
                          ? "Chat ›"
                          : "›"}
                    </span>
                  </button>
                </StaggerItem>
              );
            }

            const subtitle =
              item.kind === "news"
                ? `News · ${formatRelativeTime(item.publishedAt)}`
                : item.subtitle;

            const cardContent = (
              <div className="native-press flex h-[76px] w-full items-center gap-3 rounded-[18px] bg-[#f4f6fb] p-2.5">
                <div className="relative size-[56px] shrink-0 overflow-hidden rounded-[14px] bg-white">
                  {item.thumbnailUrl && (
                    <Image
                      src={item.thumbnailUrl}
                      alt={item.title}
                      fill
                      className="object-cover"
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-bold text-[#111111]">
                    {item.title}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-[#5b6472]">
                    {subtitle}
                  </p>
                </div>
              </div>
            );

            return (
              <StaggerItem key={`${item.kind}-${item.id}`}>
                {item.kind === "training" && phase3Live ? (
                  <Link href={`/learn/courses/${item.slug}`} prefetch>
                    {cardContent}
                  </Link>
                ) : item.kind === "news" && phase4Live ? (
                  <Link href={`/news/${item.slug}`} prefetch>
                    {cardContent}
                  </Link>
                ) : (
                  cardContent
                )}
              </StaggerItem>
            );
          })}
        </StaggerList>
      )}

      {/* Recent Searches */}
      <FadeUp delay={0.14} className="mt-8">
        <h2 className="text-[16px] font-extrabold text-[#071a52]">
          Recent searches
        </h2>
        <div className="mt-3.5 space-y-3">
          {recentSearches.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => handleSelectRecent(term)}
              className="flex w-full cursor-pointer items-center gap-3 py-1 text-left transition-opacity active:opacity-70"
            >
              <Image
                src="/assets/search/clock.svg"
                alt=""
                width={18}
                height={18}
                unoptimized
                className="size-[18px] shrink-0"
              />
              <span className="text-[13px] font-normal text-[#111111]">
                {term}
              </span>
            </button>
          ))}
        </div>
      </FadeUp>
        </div>
      </MobileShell>
    </PhaseGate>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <MobileShell surface="white" className="items-center justify-center">
          <p className="text-[14px] font-medium text-[#5b6472]">Loading...</p>
        </MobileShell>
      }
    >
      <SearchContent />
    </Suspense>
  );
}
