import type { Metadata, Viewport } from "next";
import { Geist_Mono, Plus_Jakarta_Sans } from "next/font/google";

import "./globals.css";
import { MotionProvider } from "@/components/motion/primitives";
import { NativeAddons } from "@/components/native/native-addons";
import { PhaseProvider } from "@/components/providers/phase-provider";
import { PwaProvider } from "@/components/pwa/pwa-provider";
import { ThemeProvider } from "@/components/theme-provider";
import { cn } from "@/lib/utils";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
});

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  applicationName: "SANTP EdTech Academy",
  title: {
    default: "SANTP EdTech Academy",
    template: "%s | SANTP",
  },
  description: "Innovation · Learning · Development · Excellence",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "SANTP",
  },
  formatDetection: {
    telephone: false,
  },
  icons: {
    icon: [
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  colorScheme: "light dark",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#071a52" },
    { media: "(prefers-color-scheme: dark)", color: "#081024" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(
        "antialiased",
        fontMono.variable,
        "font-sans",
        plusJakartaSans.variable
      )}
    >
      <body className="min-h-dvh overflow-x-hidden bg-[#f4f6fb] text-[#111111] dark:bg-[#050a16] dark:text-[#f1f5f9]">
        <ThemeProvider defaultTheme="system" enableSystem>
          <MotionProvider>
            <PhaseProvider>
              <NativeAddons />
              <PwaProvider>{children}</PwaProvider>
            </PhaseProvider>
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
