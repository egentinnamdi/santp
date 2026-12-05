"use client";

import { FileText, X } from "lucide-react";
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
import {
  PageTopBar,
  triggerHaptic,
} from "@/components/navigation/page-top-bar";
import { PhaseGate, usePhase } from "@/components/providers/phase-provider";
import {
  ApiError,
  authApi,
  formatRelativeTime,
  learnApi,
  type StudyGroupDetail,
} from "@/lib/api";

const GROUP_AVATARS = [
  "/assets/learn/avatar-1.png",
  "/assets/learn/avatar-2.png",
  "/assets/learn/avatar-3.png",
  "/assets/learn/avatar-4.png",
];

export default function GroupDetailPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { isPhaseEnabled } = usePhase();
  const phase5Live = isPhaseEnabled(5);
  const slug = params?.slug ?? "";

  const [group, setGroup] = useState<StudyGroupDetail | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [filesSheetOpen, setFilesSheetOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2800);
  };

  useEffect(() => {
    if (!slug) return;
    let active = true;
    (async () => {
      try {
        const [groupRes, meRes] = await Promise.all([
          learnApi.getGroup(slug),
          authApi.getMe(),
        ]);
        if (!active) return;
        setGroup(groupRes.group);
        setAuthenticated(Boolean(meRes.authenticated && meRes.user));
      } catch {
        if (active) showToast("Could not load group details.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const handleJoinToggle = async () => {
    if (!group || mutating) return;
    triggerHaptic(8);

    if (!authenticated) {
      showToast("Sign in to join this group.");
      router.push("/login");
      return;
    }

    if (group.isMember) {
      if (phase5Live) {
        router.push(`/chats/${group.slug}`);
      } else {
        showToast("Group chat opens in Phase 5 (Chats).");
      }
      return;
    }

    setMutating(true);
    try {
      const res = await learnApi.joinGroup(group.slug);
      setGroup(res.group);
      showToast(res.message);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Could not join group."
      );
    } finally {
      setMutating(false);
    }
  };

  const handleLeaveGroup = async () => {
    if (!group || mutating) return;
    triggerHaptic(6);
    setMutating(true);
    try {
      const res = await learnApi.leaveGroup(group.slug);
      setGroup(res.group);
      showToast(res.message);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : "Could not leave group."
      );
    } finally {
      setMutating(false);
    }
  };

  const latestFile = group?.files[0] ?? null;
  const extraCount = group ? Math.max(0, group.memberCount - 4) : 0;

  return (
    <PhaseGate minPhase={3} title="Learning Hub Paused">
      <MobileShell surface="white" fixedLayout bleedTop bleedBottom>
        <PageTopBar title="Group" backHref="/learn" bordered />

        <div className="native-scroll min-h-0 flex-1 px-6 pb-8 pt-4">
          {loading ? (
            <div className="space-y-4">
              <div className="h-[196px] animate-pulse rounded-[22px] bg-[#071a52]/15" />
              <div className="h-[72px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
              <div className="h-[72px] animate-pulse rounded-[18px] bg-[#f4f6fb]" />
            </div>
          ) : !group ? (
            <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
              <p className="text-[18px] font-extrabold text-[#071a52]">
                Group not found
              </p>
              <Link
                href="/learn"
                className="native-press mt-4 inline-flex h-[46px] items-center rounded-[14px] bg-[#0a47c2] px-6 text-[14px] font-bold text-white"
              >
                Back to Learning Hub
              </Link>
            </div>
          ) : (
            <FadeUp className="space-y-3">
              {/* Navy Hero Card */}
              <div className="relative h-[196px] overflow-hidden rounded-[22px] bg-[#071a52] p-5 text-white">
                {/* Decorative Blue & Orange Arcs */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-[56px] -top-[60px] size-[180px] rounded-full bg-[#0a47c2]"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-[22px] -top-[24px] size-[100px] rounded-full bg-[#ff7a00]"
                />

                <div className="relative z-10 flex h-full flex-col justify-between">
                  <div>
                    <h2 className="max-w-[220px] truncate text-[24px] font-extrabold leading-tight text-white">
                      {group.name}
                    </h2>
                    <p className="mt-1.5 text-[12px] font-normal text-white/85">
                      {group.meetingSchedule}
                    </p>
                  </div>

                  <div>
                    {/* Overlapping Member Avatars */}
                    <div className="flex items-center">
                      {GROUP_AVATARS.map((src, i) => (
                        <div
                          key={src}
                          className="relative size-[44px] overflow-hidden rounded-full border-2 border-[#071a52] bg-[#19307a]"
                          style={{ marginLeft: i === 0 ? 0 : -14 }}
                        >
                          <Image
                            src={src}
                            alt=""
                            fill
                            unoptimized
                            className="object-cover"
                          />
                        </div>
                      ))}
                      {extraCount > 0 && (
                        <div
                          className="relative flex size-[44px] items-center justify-center rounded-full border-2 border-[#071a52] bg-white text-[13px] font-bold text-[#071a52]"
                          style={{ marginLeft: -14 }}
                        >
                          +{extraCount}
                        </div>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <p className="text-[11px] font-bold text-white">
                        {group.memberCount} of {group.maxMembers} members
                      </p>
                      {group.isMember && (
                        <button
                          type="button"
                          disabled={mutating}
                          onClick={() => void handleLeaveGroup()}
                          className="cursor-pointer text-[11px] font-semibold text-white/75 underline hover:text-white"
                        >
                          Leave group
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Next Meeting Row */}
              <div className="mt-5 flex h-[72px] items-center gap-3.5 rounded-[18px] border border-[#e6e9f0] bg-white px-3.5">
                <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#fff1e3]">
                  <Image
                    src="/assets/learn/icon-clock-orange.svg"
                    alt=""
                    width={20}
                    height={20}
                    unoptimized
                    className="size-[20px]"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[14px] font-bold text-[#111111]">
                    Next meeting
                  </p>
                  <p className="mt-0.5 truncate text-[12px] text-[#5b6472]">
                    {group.nextMeetingLabel}
                  </p>
                </div>
              </div>

              {/* Shared Files Row */}
              <button
                type="button"
                onClick={() => {
                  triggerHaptic(6);
                  setFilesSheetOpen(true);
                }}
                className="native-press flex h-[72px] w-full cursor-pointer items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-3.5 text-left"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex size-[44px] shrink-0 items-center justify-center rounded-[14px] bg-[#eaf0fd]">
                    <Image
                      src="/assets/learn/icon-file-blue.svg"
                      alt=""
                      width={20}
                      height={20}
                      unoptimized
                      className="size-[20px]"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[14px] font-bold text-[#111111]">
                      Shared files
                    </p>
                    <p className="mt-0.5 text-[12px] text-[#5b6472]">
                      {group.files.length}{" "}
                      {group.files.length === 1 ? "document" : "documents"}
                    </p>
                  </div>
                </div>
                <span className="pl-2 text-[22px] leading-none text-[#5b6472]">
                  ›
                </span>
              </button>

              {/* Latest Activity Row */}
              {latestFile && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic(6);
                    setFilesSheetOpen(true);
                  }}
                  className="native-press flex h-[72px] w-full cursor-pointer items-center justify-between rounded-[18px] border border-[#e6e9f0] bg-white px-3.5 text-left"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="relative size-[44px] shrink-0 overflow-hidden rounded-full bg-[#f4f6fb]">
                      <Image
                        src={
                          latestFile.sharedByAvatarUrl ||
                          "/assets/learn/avatar-mmesoma.png"
                        }
                        alt={latestFile.sharedByName}
                        fill
                        unoptimized
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-bold text-[#111111]">
                        {latestFile.sharedByName} shared a document
                      </p>
                      <p className="mt-0.5 text-[12px] text-[#5b6472]">
                        {formatRelativeTime(latestFile.createdAt)}
                      </p>
                    </div>
                  </div>
                  <span className="pl-2 text-[22px] leading-none text-[#5b6472]">
                    ›
                  </span>
                </button>
              )}

              {/* Topic Info */}
              <div className="rounded-[18px] bg-[#f4f6fb] px-4 py-3.5">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#5b6472]">
                  Focus Topic
                </p>
                <p className="mt-1 text-[13px] font-medium text-[#111111]">
                  {group.topic}
                </p>
              </div>
            </FadeUp>
          )}
        </div>

        {/* Fixed Bottom CTA Bar */}
        {group && (
          <div className="native-chrome pwa-safe-bottom z-30 shrink-0 border-t border-[#f0f2f7] bg-white/95 px-6 pt-3 backdrop-blur-md">
            <button
              type="button"
              disabled={mutating}
              onClick={() => void handleJoinToggle()}
              className="native-press flex h-[56px] w-full cursor-pointer items-center justify-center rounded-[16px] bg-[#0a47c2] text-[15px] font-bold text-white disabled:opacity-60"
            >
              {mutating
                ? "Updating..."
                : group.isMember
                  ? "Open group chat"
                  : "Join group"}
            </button>
          </div>
        )}

        {/* Shared Files Sheet */}
        <AnimatePresence>
          {filesSheetOpen && group && (
            <motion.div
              key="files-sheet"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFilesSheetOpen(false)}
              className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4"
            >
              <motion.div
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: 40, opacity: 0 }}
                transition={SPRING_SNAPPY}
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-[398px] rounded-[24px] bg-white p-5 shadow-2xl"
                style={{
                  marginBottom: "calc(env(safe-area-inset-bottom, 0px) + 8px)",
                }}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[16px] font-extrabold text-[#071a52]">
                      Shared files
                    </p>
                    <p className="text-[12px] text-[#5b6472]">
                      {group.name} · {group.files.length} items
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close"
                    onClick={() => setFilesSheetOpen(false)}
                    className="flex size-8 cursor-pointer items-center justify-center rounded-full bg-[#f4f6fb] text-[#5b6472]"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className="mt-4 max-h-[50vh] space-y-2.5 overflow-y-auto">
                  {group.files.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-3 rounded-[14px] bg-[#f4f6fb] px-3.5 py-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-[#eaf0fd] text-[#0a47c2]">
                          <FileText className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-bold text-[#111111]">
                            {file.title}
                          </p>
                          <p className="text-[11px] text-[#5b6472]">
                            {file.fileType} · {file.fileSizeLabel} ·{" "}
                            {file.sharedByName}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Toast */}
        <AnimatePresence>
          {toast && (
            <motion.div
              key="group-toast"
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
