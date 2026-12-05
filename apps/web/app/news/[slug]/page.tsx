"use client";

import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  FadeUp,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import { triggerHaptic } from "@/components/navigation/page-top-bar";
import { PhaseGate, usePhase } from "@/components/providers/phase-provider";
import {
  ApiError,
  type ChatPersonItem,
  chatsApi,
  formatRelativeTime,
  newsApi,
  type NewsCategory,
  type NewsPostDetail,
  type NewsPostItem,
} from "@/lib/api";
import { getCached, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

const CATEGORY_LABEL: Record<NewsCategory, string> = {
  academy: "ACADEMY",
  events: "EVENTS",
  christian: "CHRISTIAN MESSAGES",
};

export default function NewsDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { isPhaseEnabled } = usePhase();
  const phase6Live = isPhaseEnabled(6);
  const slug = params?.slug ?? "";

  const [post, setPost] = useState<NewsPostDetail | null>(null);
  const [sharePeople, setSharePeople] = useState<ChatPersonItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [liking, setLiking] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2600);
  };

  useEffect(() => {
    if (!slug) return;
    let active = true;

    (async () => {
      // 0ms instant hydration from feed/home cache before background fetch
      const cachedDetail = getCached<NewsPostDetail>(`news:detail:${slug}`);
      if (active && cachedDetail) {
        setPost(cachedDetail);
        setLoading(false);
      } else {
        const cachedPreview = getCached<NewsPostItem>(`news:preview:${slug}`);
        if (active && cachedPreview) {
          setPost({
            id: cachedPreview.id,
            slug: cachedPreview.slug,
            title: cachedPreview.title,
            summary: cachedPreview.summary,
            body: cachedPreview.summary ?? "",
            category: "events",
            authorId: null,
            authorLabel: cachedPreview.authorLabel,
            authorInitials: "SA",
            thumbnailUrl: cachedPreview.thumbnailUrl,
            heroVariant:
              cachedPreview.slug === "exhibition-entries-open"
                ? "expo"
                : "photo",
            heroKicker:
              cachedPreview.slug === "exhibition-entries-open"
                ? "EXPO\n’26"
                : null,
            isFeatured: false,
            status: "approved",
            likesCount: 0,
            commentsCount: 0,
            isLiked: false,
            publishedAt: cachedPreview.publishedAt,
            createdAt: cachedPreview.publishedAt,
          });
          setLoading(false);
        }
      }

      try {
        const res = await newsApi.getPost(slug);
        if (!active) return;
        setPost(res.post);
        setCached(`news:detail:${slug}`, res.post);
      } catch {
        if (active && !cachedDetail) {
          showToast("Could not load this story.");
        }
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [slug]);

  const handleToggleLike = async () => {
    if (!post || liking) return;
    triggerHaptic(10);

    const prevLiked = post.isLiked;
    const prevCount = post.likesCount;

    // Optimistic instant toggle
    setPost((p) =>
      p
        ? {
            ...p,
            isLiked: !prevLiked,
            likesCount: Math.max(0, prevCount + (prevLiked ? -1 : 1)),
          }
        : p
    );

    setLiking(true);
    try {
      const res = await newsApi.toggleLike(post.slug);
      setPost((p) => {
        if (!p) return p;
        const next = { ...p, isLiked: res.liked, likesCount: res.likesCount };
        setCached(`news:detail:${post.slug}`, next);
        return next;
      });
    } catch (err) {
      // Roll back optimistic state
      setPost((p) =>
        p ? { ...p, isLiked: prevLiked, likesCount: prevCount } : p
      );
      if (err instanceof ApiError && err.status === 401) {
        showToast("Log in to like stories.");
        router.push("/login");
      } else {
        showToast("Could not update like right now.");
      }
    } finally {
      setLiking(false);
    }
  };

  // Load real registered members when Share sheet opens
  useEffect(() => {
    if (!shareOpen || !phase6Live) return;
    let active = true;
    (async () => {
      try {
        const res = await chatsApi.listPeople();
        if (active) setSharePeople(res.people.slice(0, 8));
      } catch {
        // Unauthenticated or unavailable — device share & copy link still work
      }
    })();
    return () => {
      active = false;
    };
  }, [shareOpen, phase6Live]);

  const handleShareToPerson = async (person: ChatPersonItem) => {
    if (!post) return;
    triggerHaptic(8);
    setShareOpen(false);
    try {
      const res = await chatsApi.openDirectChat(person.id);
      setCached(`chat:meta:${res.conversation.slug}`, res.conversation);
      const shareUrl =
        typeof window !== "undefined" ? window.location.href : "";
      const prefill = `Check out "${post.title}" ${shareUrl}`.trim();
      router.push(
        `/chats/${res.conversation.slug}?prefill=${encodeURIComponent(prefill)}`
      );
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        showToast("Log in to share directly in Chats.");
        router.push("/login");
      } else {
        showToast(`Could not open chat with ${person.fullName}.`);
      }
    }
  };

  const handleCopyLink = async () => {
    triggerHaptic(8);
    const url =
      typeof window !== "undefined" ? window.location.href : "";
    try {
      await navigator.clipboard.writeText(url);
      setShareOpen(false);
      showToast("Story link copied!");
    } catch {
      setShareOpen(false);
      showToast("Copy link unavailable on this browser.");
    }
  };

  const handleNativeShare = async () => {
    if (!post || typeof navigator === "undefined") return;
    if ("share" in navigator) {
      try {
        await navigator.share({
          title: post.title,
          text: post.summary ?? post.title,
          url: window.location.href,
        });
        setShareOpen(false);
        return;
      } catch {
        // User dismissed native share sheet
      }
    }
    setShareOpen(true);
  };

  const paragraphs = (post?.body || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <PhaseGate minPhase={4} title="News & Posts Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref="/news"
        className="relative"
      >
        {/* Floating Fixed Top Action Buttons over Hero */}
        <div className="native-chrome pwa-safe-top pointer-events-none absolute left-0 right-0 top-0 z-30 flex items-center justify-between px-6 pb-2">
          <button
            type="button"
            aria-label="Back"
            onClick={() => {
              triggerHaptic(6);
              router.back();
            }}
            className="native-press pointer-events-auto flex size-[44px] cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white/95 shadow-sm backdrop-blur-sm"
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

          <button
            type="button"
            aria-label="Share story"
            onClick={() => {
              triggerHaptic(6);
              setShareOpen(true);
            }}
            className="native-press pointer-events-auto flex size-[44px] cursor-pointer items-center justify-center rounded-[22px] border border-[#e6e9f0] bg-white/95 shadow-sm backdrop-blur-sm"
          >
            <Image
              src="/assets/news/icon-share.svg"
              alt=""
              width={22}
              height={22}
              unoptimized
              className="size-[22px]"
            />
          </button>
        </div>

        {/* Scrollable Article Content */}
        <div className="native-scroll min-h-0 flex-1 pb-8">
          {loading ? (
            <div>
              <div className="h-[300px] animate-pulse bg-[#071a52]/15" />
              <div className="space-y-3 px-6 pt-6">
                <div className="h-4 w-20 animate-pulse rounded bg-[#f4f6fb]" />
                <div className="h-7 w-4/5 animate-pulse rounded bg-[#f4f6fb]" />
                <div className="h-20 w-full animate-pulse rounded bg-[#f4f6fb]" />
              </div>
            </div>
          ) : !post ? (
            <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
              <p className="text-[18px] font-extrabold text-[#071a52]">
                Story not found
              </p>
              <Link
                href="/news"
                className="native-press mt-4 inline-flex h-[46px] items-center rounded-[14px] bg-[#0a47c2] px-6 text-[14px] font-bold text-white"
              >
                Back to News
              </Link>
            </div>
          ) : (
            <>
              {/* Hero Banner */}
              <div className="relative h-[304px] w-full overflow-hidden bg-[#071a52]">
                {post.heroVariant === "expo" ? (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-[70px] -top-[30px] size-[320px] rounded-full bg-[#0a47c2]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -right-[20px] top-[20px] size-[220px] rounded-full bg-[#ff7a00]"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute right-[35px] top-[75px] size-[110px] rounded-full bg-[#f5b400]"
                    />
                    {post.heroKicker && (
                      <div className="absolute bottom-7 left-6 whitespace-pre-line text-[54px] font-extrabold leading-[1.06] tracking-[-1.1px] text-white">
                        {post.heroKicker}
                      </div>
                    )}
                  </>
                ) : post.thumbnailUrl ? (
                  <>
                    <Image
                      src={post.thumbnailUrl}
                      alt={post.title}
                      fill
                      unoptimized
                      className="object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#071a52]/65 via-transparent to-black/20" />
                  </>
                ) : null}
              </div>

              {/* Article Body */}
              <FadeUp className="px-6 pt-6">
                <p
                  className={cn(
                    "text-[11px] font-extrabold uppercase tracking-[0.03em]",
                    post.category === "christian"
                      ? "text-[#ff7a00]"
                      : "text-[#0a47c2]"
                  )}
                >
                  {CATEGORY_LABEL[post.category]}
                </p>

                <h1 className="mt-2 text-[24px] font-extrabold leading-[1.2] tracking-[-0.48px] text-[#071a52]">
                  {post.title}
                </h1>

                {/* Author Row */}
                <div className="mt-5 flex items-center gap-3">
                  <div className="flex size-[40px] shrink-0 items-center justify-center rounded-full bg-[#071a52] text-[12px] font-extrabold text-white">
                    {post.authorInitials}
                  </div>
                  <div>
                    <p className="text-[13px] font-bold text-[#111111]">
                      {post.authorLabel}
                    </p>
                    <p className="text-[11px] font-normal text-[#5b6472]">
                      Approved · {formatRelativeTime(post.publishedAt)}
                    </p>
                  </div>
                </div>

                {/* Paragraphs */}
                <div className="mt-6 space-y-4 text-[14px] font-normal leading-[1.6] text-[#333a46]">
                  {paragraphs.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </FadeUp>
            </>
          )}
        </div>

        {/* Fixed Bottom Like + Comments Action Bar */}
        {post && (
          <div className="native-chrome pwa-safe-bottom z-30 flex shrink-0 items-center gap-3 border-t border-[#e6e9f0] bg-white/95 px-6 pt-3 backdrop-blur-md">
            <motion.button
              type="button"
              whileTap={{ scale: 0.93 }}
              transition={SPRING_SNAPPY}
              onClick={() => void handleToggleLike()}
              className={cn(
                "flex h-[48px] min-w-[92px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[16px] px-4 transition-colors",
                post.isLiked ? "bg-[#fff1e3]" : "bg-[#f4f6fb]"
              )}
            >
              <Image
                src={
                  post.isLiked
                    ? "/assets/news/icon-heart-liked.svg"
                    : "/assets/news/icon-heart.svg"
                }
                alt=""
                width={22}
                height={22}
                unoptimized
                className="size-[22px]"
              />
              <span className="text-[13px] font-bold text-[#111111]">
                {post.likesCount}
              </span>
            </motion.button>

            <Link
              href={`/news/${post.slug}/comments`}
              prefetch
              onPointerDown={() =>
                router.prefetch(`/news/${post.slug}/comments`)
              }
              onClick={() => triggerHaptic(6)}
              className="native-press flex h-[48px] flex-1 items-center justify-center rounded-[16px] bg-[#0a47c2] text-[14px] font-bold text-white"
            >
              {post.commentsCount}{" "}
              {post.commentsCount === 1 ? "comment" : "comments"}
            </Link>
          </div>
        )}

        {/* 64 Share Modal Sheet */}
        <AnimatePresence>
          {shareOpen && post && (
            <motion.div
              key="share-sheet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShareOpen(false)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3"
            >
              <motion.div
                initial={{ y: 60, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 60, opacity: 0 }}
                transition={SPRING_SNAPPY}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[406px] rounded-[28px] bg-white px-6 pb-6 pt-5 shadow-2xl"
                style={{
                  marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 4px)",
                }}
              >
                <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#e6e9f0]" />
                <h2 className="text-[22px] font-extrabold text-[#071a52]">
                  Send to
                </h2>

                {/* Real Registered Members */}
                {sharePeople.length > 0 && (
                  <div className="mt-4 flex items-start gap-4 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {sharePeople.map((person) => {
                      const firstName =
                        person.fullName.trim().split(/\s+/)[0] ||
                        person.fullName;
                      return (
                        <button
                          key={person.id}
                          type="button"
                          onClick={() => void handleShareToPerson(person)}
                          className="native-press flex w-[64px] shrink-0 cursor-pointer flex-col items-center"
                        >
                          <div className="flex size-[58px] items-center justify-center rounded-full bg-[#071a52] text-[14px] font-extrabold text-white">
                            {person.initials}
                          </div>
                          <span className="mt-2 w-full truncate text-center text-[11px] font-bold text-[#111111]">
                            {firstName}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Action Rows */}
                <div className="mt-6 space-y-2.5">
                  <button
                    type="button"
                    onClick={() => void handleNativeShare()}
                    className="native-press flex h-[68px] w-full cursor-pointer items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-3.5 text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex size-[44px] items-center justify-center rounded-[14px] bg-[#eaf0fd]">
                        <Image
                          src="/assets/news/icon-chat.svg"
                          alt=""
                          width={20}
                          height={20}
                          unoptimized
                          className="size-[20px]"
                        />
                      </div>
                      <div>
                        <p className="text-[14px] font-bold text-[#111111]">
                          Share via device
                        </p>
                        <p className="text-[12px] text-[#5b6472]">
                          WhatsApp, Telegram, messages
                        </p>
                      </div>
                    </div>
                    <span className="text-[22px] text-[#5b6472]">›</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyLink()}
                    className="native-press flex h-[68px] w-full cursor-pointer items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-3.5 text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex size-[44px] items-center justify-center rounded-[14px] bg-[#eaf0fd]">
                        <Image
                          src="/assets/news/icon-link.svg"
                          alt=""
                          width={20}
                          height={20}
                          unoptimized
                          className="size-[20px]"
                        />
                      </div>
                      <div>
                        <p className="text-[14px] font-bold text-[#111111]">
                          Copy link
                        </p>
                        <p className="text-[12px] text-[#5b6472]">
                          Share anywhere
                        </p>
                      </div>
                    </div>
                    <span className="text-[22px] text-[#5b6472]">›</span>
                  </button>

                  <Link
                    href="/news/new"
                    onClick={() => {
                      triggerHaptic(6);
                      setShareOpen(false);
                    }}
                    className="native-press flex h-[68px] w-full items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-3.5 text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex size-[44px] items-center justify-center rounded-[14px] bg-[#eaf0fd]">
                        <Image
                          src="/assets/news/tab-news-active.svg"
                          alt=""
                          width={20}
                          height={20}
                          unoptimized
                          className="size-[20px]"
                        />
                      </div>
                      <div>
                        <p className="text-[14px] font-bold text-[#111111]">
                          Post to News
                        </p>
                        <p className="text-[12px] text-[#5b6472]">
                          An admin reviews it first
                        </p>
                      </div>
                    </div>
                    <span className="text-[22px] text-[#5b6472]">›</span>
                  </Link>
                </div>

                <button
                  type="button"
                  onClick={() => setShareOpen(false)}
                  className="native-press mt-4 flex h-[52px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
                >
                  Cancel
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key="detail-toast"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={{ duration: 0.22, ease: STANDARD_EASE }}
              className="pointer-events-none fixed bottom-24 left-1/2 z-40 w-[calc(100%-3rem)] max-w-[360px] -translate-x-1/2 rounded-[14px] bg-[#071a52] px-4 py-3 text-center text-[13px] font-semibold text-white shadow-lg"
            >
              {toast}
            </motion.div>
          )}
        </AnimatePresence>
      </MobileShell>
    </PhaseGate>
  );
}
