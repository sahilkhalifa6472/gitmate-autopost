import Link from "next/link";
import { Legal } from "@/components/legal";
import { base } from "@/lib/site";
export const metadata = { title: "About git.mate", description: "Who runs git.mate, how we pick the free open-source apps we feature, and how to reach us.", alternates: { canonical: "/about" } };

export default async function About() {
  const { repos, settings } = await base();
  const mail = settings.contactEmail;
  return (
    <Legal title="About git.mate">
      <p>git.mate is a small, independent project from India that helps people find good free and open-source apps. It started as the <a href={`https://www.instagram.com/${settings.instagram}`} target="_blank" rel="noreferrer">@{settings.instagram}</a> Instagram page, where we post one open-source GitHub app every day as a short video. www.gitmate.site is the home for all of those apps in one place: {repos.length} apps so far.</p>
      <h2>Who it is for</h2>
      <p>New builders, &quot;vibe-coders&quot; and everyday people who want useful software without paying for it or digging through GitHub. Every page explains what an app does in plain English, shows real screenshots, and gives install steps anyone can follow.</p>
      <h2>How we pick apps</h2>
      <ul>
        <li>A person on our team opens every repository before it is listed. We check that it is open source, that it works, and that it solves a real problem.</li>
        <li>We read the README and the license, look at recent activity and take screenshots from the project itself.</li>
        <li>Star counts, forks and update dates come live from GitHub, so the numbers on each page stay current.</li>
        <li>We skip abandoned projects, apps that need a paid account to do anything, and anything that looks unsafe.</li>
      </ul>
      <h2>How git.mate is funded</h2>
      <p>Browsing the site is free and needs no account. Developers can pay to have their project featured in a reel; featured listings are always marked. We may also show ads from Google AdSense. Ads and paid features never change which apps we recommend or what we write about them.</p>
      <h2>What we publish</h2>
      <ul>
        <li><Link href="/">App pages</Link> with screenshots, features, platforms and install steps.</li>
        <li><Link href="/blog">The blog</Link>: guides for each app, weekly top GitHub repos and &quot;best free apps&quot; lists for Windows, Mac, Linux and Android.</li>
        <li><Link href="/collections">Collections</Link> of apps grouped by what they help you do.</li>
      </ul>
      <h2>Find us</h2>
      <p>Instagram <a href={`https://www.instagram.com/${settings.instagram}`} target="_blank" rel="noreferrer">@{settings.instagram}</a>, YouTube <a href="https://www.youtube.com/@gitmatedev" target="_blank" rel="noreferrer">@gitmatedev</a> and X <a href="https://x.com/gitmate_site" target="_blank" rel="noreferrer">@gitmate_site</a>.{mail ? <> Email: <a href={`mailto:${mail}`}>{mail}</a>.</> : null} More ways to reach us are on the <Link href="/contact">contact page</Link>.</p>
    </Legal>
  );
}
