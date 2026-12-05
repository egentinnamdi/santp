"use client";

import { MessageCircle, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { MobileShell } from "@/components/auth/mobile-shell";
import {
  FadeUp,
  SPRING_SNAPPY,
  STANDARD_EASE,
} from "@/components/motion/primitives";
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate, usePhase } from "@/components/providers/phase-provider";
import {
  ApiError,
  authApi,
  type AuthUser,
  chatsApi,
  newsApi,
  type NewsCommentItem,
} from "@/lib/api";
import { invalidateCache, setCached } from "@/lib/client-cache";
import { cn } from "@/lib/utils";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export default function NewsCommentsPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { isPhaseEnabled } = usePhase();
  const phase6Live = isPhaseEnabled(6);
  const slug = params?.slug ?? "";
  const inputRef = useRef<HTMLInputElement>(null);

  const [me, setMe] = useState<AuthUser | null>(null);
  const [comments, setComments] = useState<NewsCommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState("");
  const [replyTarget, setReplyTarget] = useState<NewsCommentItem | null>(null);
  const [selectedProfile, setSelectedProfile] =
    useState<NewsCommentItem | null>(null);
  const [startingDm, setStartingDm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [showSentScreen, setShowSentScreen] = useState(false);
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
      try {
        const [commentsRes, meRes] = await Promise.all([
          newsApi.listComments(slug),
          authApi.getMe(),
        ]);
        if (!active) return;
        setComments(commentsRes.comments);
        if (meRes.authenticated && meRes.user) {
          setMe(meRes.user);
        }
      } catch {
        if (active) showToast("Could not load comments.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  // Group top-level comments and their nested replies cleanly
  const threaded = useMemo(() => {
    const roots = comments.filter((c) => !c.parentId);
    const repliesByParent = new Map<string, NewsCommentItem[]>();
    for (const c of comments) {
      if (c.parentId) {
        const list = repliesByParent.get(c.parentId) ?? [];
        list.push(c);
        repliesByParent.set(c.parentId, list);
      }
    }
    return roots.map((root) => ({
      root,
      replies: repliesByParent.get(root.id) ?? [],
    }));
  }, [comments]);

  const handleToggleLike = async (target: NewsCommentItem) => {
    triggerHaptic(8);
    const prevLiked = target.isLiked;
    const prevCount = target.likesCount;

    setComments((list) =>
      list.map((c) =>
        c.id === target.id
          ? {
              ...c,
              isLiked: !prevLiked,
              likesCount: Math.max(0, prevCount + (prevLiked ? -1 : 1)),
            }
          : c
      )
    );

    try {
      const res = await newsApi.toggleCommentLike(target.id);
      setComments((list) =>
        list.map((c) =>
          c.id === target.id
            ? { ...c, isLiked: res.liked, likesCount: res.likesCount }
            : c
        )
      );
    } catch (err) {
      setComments((list) =>
        list.map((c) =>
          c.id === target.id
            ? { ...c, isLiked: prevLiked, likesCount: prevCount }
            : c
        )
      );
      if (err instanceof ApiError && err.status === 401) {
        showToast("Log in to like comments.");
        router.push("/login");
      }
    }
  };

  const handleReplyTap = (comment: NewsCommentItem) => {
    triggerHaptic(6);
    // Reply to root parent if tapping reply on an already-nested reply
    const rootId = comment.parentId ?? comment.id;
    const rootComment = comments.find((c) => c.id === rootId) ?? comment;
    setReplyTarget({ ...rootComment, authorName: comment.authorName });
    inputRef.current?.focus();
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || submitting) return;
    triggerHaptic(8);
    setSubmitting(true);

    try {
      const res = await newsApi.createComment(slug, {
        body: draft.trim(),
        parentId: replyTarget?.id ?? null,
      });
      setComments((prev) => [...prev, res.comment]);
      setDraft("");
      setReplyTarget(null);
      invalidateCache(`news:detail:${slug}`);
      invalidateCache("news:feed:");
      setShowSentScreen(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        showToast("Please sign in to post a comment.");
        router.push("/login");
      } else {
        showToast(
          err instanceof ApiError
            ? err.message
            : "Could not post your comment."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartDirectChat = async (comment: NewsCommentItem) => {
    if (startingDm) return;
    triggerHaptic(8);
    if (!me) {
      showToast("Sign in to chat with members.");
      router.push("/login");
      return;
    }
    if (comment.authorUserId === me.id) {
      showToast("That's your own comment.");
      return;
    }

    setStartingDm(true);
    try {
      const res = await chatsApi.openDirectChat(comment.authorUserId);
      setCached(`chat:meta:${res.conversation.slug}`, res.conversation);
      setSelectedProfile(null);
      router.push(`/chats/${res.conversation.slug}`);
    } catch (err) {
      showToast(
        err instanceof ApiError
          ? err.message
          : `Could not start chat with ${comment.authorName}.`
      );
    } finally {
      setStartingDm(false);
    }
  };

  const renderComment = (item: NewsCommentItem, isReply = false) => {
    const canMessage = phase6Live && (!me || item.authorUserId !== me.id);
    return (
      <div
        key={item.id}
        className={cn("flex items-start gap-3", isReply && "pl-10")}
      >
        <button
          type="button"
          disabled={!canMessage}
          onClick={() => {
            if (!canMessage) return;
            triggerHaptic(6);
            setSelectedProfile(item);
          }}
          aria-label={canMessage ? `Chat with ${item.authorName}` : undefined}
          className={cn(
            "shrink-0 rounded-full",
            canMessage && "native-press cursor-pointer"
          )}
        >
          {item.authorAvatarUrl ? (
            <div className="relative size-[36px] overflow-hidden rounded-full bg-[#f4f6fb]">
              <Image
                src={item.authorAvatarUrl}
                alt={item.authorName}
                fill
                unoptimized
                className="object-cover"
              />
            </div>
          ) : (
            <div
              className={cn(
                "flex size-[36px] items-center justify-center rounded-full text-[12px] font-extrabold",
                item.isAdminReply
                  ? "bg-[#071a52] text-white"
                  : "bg-[#eaf0fd] text-[#0a47c2]"
              )}
            >
              {getInitials(item.authorName)}
            </div>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div
            className={cn(
              "rounded-[18px] px-3.5 py-2.5",
              item.isAdminReply ? "bg-[#eaf0fd]" : "bg-[#f4f6fb]"
            )}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={!canMessage}
                onClick={() => {
                  if (!canMessage) return;
                  triggerHaptic(6);
                  setSelectedProfile(item);
                }}
                className={cn(
                  "truncate text-[12px] font-bold text-[#111111]",
                  canMessage && "cursor-pointer hover:text-[#0a47c2] hover:underline"
                )}
              >
                {item.authorName}
              </button>
              {item.isAdminReply && (
                <span className="rounded-full bg-[#071a52] px-1.5 py-0.5 text-[9px] font-bold uppercase text-white">
                  Admin
                </span>
              )}
            </div>
            <p className="mt-1 text-[12px] leading-[1.55] text-[#333a46]">
              {item.body}
            </p>
          </div>

          <div className="mt-1.5 flex items-center gap-5 pl-3 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => void handleToggleLike(item)}
              className={cn(
                "native-press cursor-pointer transition-colors",
                item.isLiked ? "text-[#ff7a00]" : "text-[#5b6472]"
              )}
            >
              {item.isLiked ? "Liked" : "Like"}
              {item.likesCount > 0 ? ` · ${item.likesCount}` : ""}
            </button>
            <button
              type="button"
              onClick={() => handleReplyTap(item)}
              className="native-press cursor-pointer text-[#5b6472] hover:text-[#0a47c2]"
            >
              Reply
            </button>
            {canMessage && (
              <button
                type="button"
                onClick={() => void handleStartDirectChat(item)}
                className="native-press inline-flex cursor-pointer items-center gap-1 text-[#0a47c2]"
              >
                <MessageCircle className="size-3" />
                Chat
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  // 66 Comment sent confirmation screen
  if (showSentScreen) {
    return (
      <PhaseGate minPhase={4} title="News & Posts Paused">
        <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
          <PageTopBar backHref={`/news/${slug}`} />

          <div className="native-scroll flex min-h-0 flex-1 flex-col items-center justify-center px-6 pb-8 text-center">
            <div className="relative flex size-[240px] items-center justify-center">
              <div className="animate-santp-ripple absolute inset-0 rounded-full bg-[#f4f6fb]" />
              <div className="absolute size-[180px] rounded-full bg-[#eaf0fd]" />
              <motion.div
                initial={{ scale: 0.72, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={SPRING_SNAPPY}
                className="relative z-10 flex size-[120px] items-center justify-center rounded-full bg-[#0a47c2] shadow-[0_14px_32px_rgba(10,71,194,0.28)]"
              >
                <Image
                  src="/assets/news/icon-chat-sent.svg"
                  alt=""
                  width={56}
                  height={56}
                  unoptimized
                  className="size-[56px]"
                />
              </motion.div>
              <span
                aria-hidden="true"
                className="animate-santp-float absolute left-[18px] top-[40px] size-[14px] rounded-full bg-[#ff7a00]"
              />
              <span
                aria-hidden="true"
                className="absolute bottom-[36px] right-[16px] size-[10px] rounded-full bg-[#f5b400]"
              />
            </div>

            <FadeUp delay={0.08}>
              <h1 className="mt-7 text-[26px] font-extrabold text-[#071a52]">
                Comment posted.
              </h1>
              <p className="mt-2 text-[13px] text-[#5b6472]">
                It now shows under the story.
              </p>
            </FadeUp>
          </div>

          <div className="native-chrome pwa-safe-bottom z-30 shrink-0 space-y-3 bg-white/95 px-6 pt-3 backdrop-blur-md">
            <button
              type="button"
              onClick={() => {
                triggerHaptic(6);
                setShowSentScreen(false);
              }}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white"
            >
              View comments
            </button>
            <Link
              href={`/news/${slug}`}
              onClick={() => triggerHaptic(6)}
              className="native-press flex h-[56px] w-full items-center justify-center rounded-[16px] bg-[#eaf0fd] text-[15px] font-bold text-[#0a47c2]"
            >
              Back to story
            </Link>
          </div>
        </MobileShell>
      </PhaseGate>
    );
  }

  return (
    <PhaseGate minPhase={4} title="News & Posts Paused">
      <MobileShell
        surface="white"
        fixedLayout
        bleedTop
        bleedBottom
        enableSwipeBack
        swipeBackHref={`/news/${slug}`}
      >
        <PageTopBar
          title={`Comments · ${comments.length}`}
          backHref={`/news/${slug}`}
          showHome={false}
          bordered
        />

        <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-5">
          {loading ? (
            <div className="space-y-4">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  className="h-[72px] animate-pulse rounded-[18px] bg-[#f4f6fb]"
                />
              ))}
            </div>
          ) : threaded.length === 0 ? (
            <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
              <p className="text-[16px] font-extrabold text-[#071a52]">
                No comments yet
              </p>
              <p className="mt-1.5 text-[13px] text-[#5b6472]">
                Start the conversation below.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {threaded.map(({ root, replies }) => (
                <div key={root.id} className="space-y-4">
                  {renderComment(root, false)}
                  {replies.map((reply) => renderComment(reply, true))}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Fixed Bottom Comment Composer */}
        <form
          onSubmit={(e) => void handleSend(e)}
          className="native-chrome pwa-safe-bottom z-30 shrink-0 border-t border-[#f0f2f7] bg-white/95 px-6 pt-3 backdrop-blur-md"
        >
          {replyTarget && (
            <div className="mb-2 flex items-center justify-between rounded-[12px] bg-[#eaf0fd] px-3 py-1.5 text-[11px] font-semibold text-[#0a47c2]">
              <span>Replying to {replyTarget.authorName}</span>
              <button
                type="button"
                aria-label="Cancel reply"
                onClick={() => setReplyTarget(null)}
                className="cursor-pointer p-0.5 text-[#0a47c2]"
              >
                <X className="size-3.5" />
              </button>
            </div>
          )}

          <div className="flex items-center gap-2.5">
            <input
              ref={inputRef}
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={
                replyTarget
                  ? `Reply to ${replyTarget.authorName}...`
                  : "Add a comment or suggestion"
              }
              className="h-[52px] min-w-0 flex-1 rounded-[26px] bg-[#f4f6fb] px-4.5 text-[13px] text-[#111111] outline-none placeholder:text-[#5b6472] focus:ring-2 focus:ring-[#0a47c2]/20"
            />
            <button
              type="submit"
              disabled={!draft.trim() || submitting}
              aria-label="Send comment"
              className="native-press flex size-[52px] shrink-0 cursor-pointer items-center justify-center rounded-[26px] bg-[#0a47c2] disabled:opacity-50"
            >
              <Image
                src="/assets/news/icon-send.svg"
                alt=""
                width={24}
                height={24}
                unoptimized
                className="size-[24px]"
              />
            </button>
          </div>
        </form>

        {/* Commenter Quick Chat Sheet */}
        <AnimatePresence>
          {selectedProfile && (
            <motion.div
              key="commenter-sheet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedProfile(null)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-3"
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={SPRING_SNAPPY}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[406px] rounded-[24px] bg-white p-5 shadow-2xl"
                style={{
                  marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 6px)",
                }}
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex size-[52px] shrink-0 items-center justify-center rounded-full bg-[#071a52] text-[15px] font-extrabold text-white">
                    {getInitials(selectedProfile.authorName)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[16px] font-extrabold text-[#071a52]">
                      {selectedProfile.authorName}
                    </p>
                    <p className="truncate text-[12px] text-[#5b6472]">
                      {selectedProfile.authorDepartment ?? "SANTP Member"}
                      {selectedProfile.isAdminReply ? " · Admin" : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setSelectedProfile(null)}
                    className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-[#f4f6fb] text-[#5b6472]"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={startingDm}
                  onClick={() => void handleStartDirectChat(selectedProfile)}
                  className="native-press mt-5 flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
                >
                  <MessageCircle className="size-4" />
                  {startingDm
                    ? "Opening chat…"
                    : `Message ${selectedProfile.authorName.split(/\s+/)[0]}`}
                </button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {toast && (
            <motion.div
              key="comments-toast"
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
