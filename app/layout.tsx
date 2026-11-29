import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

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
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@600;700&family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#0B1120] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200 overflow-hidden">
        {children}
      </body>
    </html>
  );
}
