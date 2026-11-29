import type { Metadata, Viewport } from "next";
import {
  Chakra_Petch,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
} from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

const chakraPetch = Chakra_Petch({
  weight: ["600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-display",
});

const plusJakartaSans = Plus_Jakarta_Sans({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-sans",
});

const jetBrainsMono = JetBrains_Mono({
  weight: ["500", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-mono",
});

export const metadata: Metadata = {
  title: "AutoFootball 3D — Multiplayer Stadium Football",
  description:
    "Play real-time 3D stadium football against AI or online players with physics-driven ball dynamics, selectable weather, private room codes, and global leaderboards.",
  openGraph: {
    title: "AutoFootball 3D — Multiplayer Stadium Football",
    description:
      "Real-time 3D multiplayer stadium football with physics-driven ball dynamics, weather conditions, and global leaderboards.",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "AutoFootball 3D — Multiplayer Stadium Football",
    description:
      "Real-time 3D multiplayer stadium football with physics-driven ball dynamics, weather conditions, and global leaderboards.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${chakraPetch.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable}`}
    >
      <body className="bg-[#0B1120] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200 overflow-hidden">
        {children}
      </body>
    </html>
  );
}
