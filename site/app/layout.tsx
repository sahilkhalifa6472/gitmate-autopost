import "./globals.css";
import "./tpl.css";
import type { ReactNode } from "react";
import Motion from "@/components/Motion";
import { after } from "next/server";
import { dripReels } from "@/lib/reels";

import { SITE } from "@/lib/url";
import { getSettings } from "@/lib/db";

// Google Tag Manager container (Gitmate Google account). GA4 G-6RYJMDKEN5 is loaded through it.
const GTM = process.env.NEXT_PUBLIC_GTM_ID ?? "GTM-KPRQD3BQ";
export const metadata = {
  metadataBase: new URL(SITE),
  title: { default: "git.mate · Free open-source apps, picked by hand", template: "%s · git.mate" },
  description: "Hand-picked open-source apps from the @git.mate reels, with real screenshots, live GitHub stats and install steps anyone can follow.",
  applicationName: "git.mate",
  keywords: ["open source apps", "free apps", "github repos", "best github projects", "free software alternatives", "open source alternatives", "git.mate"],
  authors: [{ name: "git.mate", url: SITE }],
  creator: "git.mate",
  publisher: "git.mate",
  category: "technology",
  formatDetection: { telephone: false, email: false, address: false },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  openGraph: { siteName: "git.mate", type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image", site: "@gitmate_site", creator: "@gitmate_site" },
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#fbfbf9" }, { media: "(prefers-color-scheme: dark)", color: "#060606" }] };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const ads = (await getSettings().catch(() => null))?.adsense || "";
  after(dripReels); // adds listings for posted reels in the background, at most once an hour
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* fonts are self-hosted in public/fonts (declared at the top of globals.css): preload the main one */}
        <link rel="preload" href="/fonts/inter-tight-latin-1.woff2" as="font" type="font/woff2" crossOrigin="" />
        {GTM && <script dangerouslySetInnerHTML={{ __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM}');` }} />}
        {ads && <meta name="google-adsense-account" content={ads} />}
        {ads && <script async src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ads}`} crossOrigin="anonymous" />}
        <script dangerouslySetInnerHTML={{ __html: `try{var t=localStorage.getItem("gm-theme");if(t)document.documentElement.dataset.theme=t}catch(e){}` }} />
      </head>
      <body>
        {GTM && <noscript><iframe src={`https://www.googletagmanager.com/ns.html?id=${GTM}`} height="0" width="0" style={{ display: "none", visibility: "hidden" }} /></noscript>}
        {children}<Motion />
      </body>
    </html>
  );
}
