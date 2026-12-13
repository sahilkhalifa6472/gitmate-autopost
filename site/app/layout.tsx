import "./globals.css";
import "./tpl.css";
import type { ReactNode } from "react";
import Motion from "@/components/Motion";
import { after } from "next/server";
import { dripReels } from "@/lib/reels";

const SITE = process.env.SITE_URL || "https://gitmate.site";
export const metadata = {
  metadataBase: new URL(SITE),
  title: { default: "git.mate · Free open-source apps, picked by hand", template: "%s · git.mate" },
  description: "Hand-picked open-source apps from the @git.mate reels, with real screenshots, live GitHub stats and install steps anyone can follow.",
  openGraph: { siteName: "git.mate", type: "website" },
  twitter: { card: "summary_large_image" },
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fbfbf9" }, { media: "(prefers-color-scheme: dark)", color: "#060606" }] };

export default function RootLayout({ children }: { children: ReactNode }) {
  after(dripReels); // adds listings for posted reels in the background, at most once an hour
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@500;700&family=Instrument+Serif:ital@1&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("gm-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}` }} />
      </head>
      <body>{children}<Motion /></body>
    </html>
  );
}
