import type { Metadata } from "next";
import Link from "next/link";
import { Countdown, DmFeature } from "@/components/client";
import Explainer from "@/components/Explainer";
import { Icon } from "@/components/ui";
import { OPENS_AT } from "@/lib/launch";
import { base, DM_BUILDERS } from "@/lib/site";

// The countdown people see on "/" until launch (middleware.ts rewrites to this page).
export const revalidate = 3600;
const title = "Something opens on Friday · git.mate", description = "One last drop before 2027. Friday 25 December, 8:00 PM India, 9:30 AM New York.";
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: "/" }, openGraph: { url: "/", title, description }, twitter: { title, description } };

export default async function Soon() {
  const { settings: s } = await base();
  return (
    <main className="soon">
      <header>
        <span className="logo"><span className="bead">&gt;_</span>git.mate</span>
        <a className="sbtn" href={`https://instagram.com/${s.instagram}`} target="_blank" rel="noreferrer"><Icon n="ig" s={16} /> Follow</a>
      </header>
      <div className="sgrid">
        <div className="sbox"><video src="/soon/box.mp4" poster="/soon/box.webp" autoPlay muted loop playsInline aria-label="A locked black box with a git.mate lock, shaking, light coming out" /></div>
        <div className="stx">
          <h1>One last drop<br /><span className="ser">before 2027.</span></h1>
          <p className="sp">It’s been locked in this box for weeks. It opens on Friday.</p>
          <Countdown to={OPENS_AT} reload />
          <p className="swhen"><b>Friday, 25 December</b><span>8:00 PM India</span><span>9:30 AM New York</span></p>
          <Explainer />
          <DmFeature ig={s.instagram} />
          <p className="sline">{DM_BUILDERS} builders already in line</p>
        </div>
      </div>
      <footer><Link href="/blog">Read the blog</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link></footer>
    </main>
  );
}
