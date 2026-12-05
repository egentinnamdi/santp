import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="pwa-safe-y pl-safe pr-safe flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="text-xl font-semibold tracking-tight">
          You&apos;re offline
        </h1>
        <p className="text-sm text-muted-foreground">
          Check your internet connection and try again.
        </p>
        <Link
          href="/"
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground"
        >
          Retry
        </Link>
      </div>
    </main>
  );
}
