import { cn } from "@/lib/utils";

interface MobileShellProps {
  children: React.ReactNode;
  className?: string;
  surface?: "white" | "navy" | "blue";
  bleedTop?: boolean;
  bleedBottom?: boolean;
}

export function MobileShell({
  children,
  className,
  surface = "white",
  bleedTop = false,
  bleedBottom = false,
}: MobileShellProps) {
  const surfaceStyles = {
    white: "bg-white text-[#111111]",
    navy: "bg-[#071a52] text-white",
    blue: "bg-[#0a47c2] text-white",
  }[surface];

  return (
    <div className="flex min-h-dvh w-full justify-center bg-[#edf1f7] sm:py-6">
      <main
        className={cn(
          "pl-safe pr-safe relative flex min-h-dvh w-full max-w-[430px] flex-col overflow-x-hidden sm:min-h-[844px] sm:rounded-[32px] sm:shadow-[0_24px_60px_rgba(7,26,82,0.14)]",
          !bleedTop && !bleedBottom && "pwa-safe-y",
          !bleedTop && bleedBottom && "pwa-safe-top",
          bleedTop && !bleedBottom && "pwa-safe-bottom",
          surfaceStyles
        )}
      >
        <div className={cn("flex flex-1 flex-col", className)}>{children}</div>
      </main>
    </div>
  );
}
