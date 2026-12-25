import Link from "next/link";
import { Legal } from "@/components/legal";
import { getSettings } from "@/lib/db";
export const metadata = { title: "Privacy Policy", alternates: { canonical: "/privacy" } };

export default async function Privacy() {
  const s = await getSettings();
  const mail = s.contactEmail;
  return (
    <Legal title="Privacy Policy">
      <p>git.mate (&quot;we&quot;) runs www.gitmate.site, the @git.mate Instagram page and the Git Mate YouTube channel (@gitmatedev). This page explains what data we handle and why.</p>
      <h2>Website visitors</h2>
      <p>We use Google Analytics (through Google Tag Manager) to count visits and see which pages are useful. It uses cookies and collects standard usage data such as pages viewed, device type and approximate location. We do not sell this data.</p>
      <p>We also keep our own simple visit counts: pages viewed, buttons clicked, words searched on this site, device type, country and the site you came from. This counter uses no cookies, does not store your IP address and cannot follow you from one day to the next.</p>
      <h2>Advertising (Google AdSense)</h2>
      <p>We may show ads served by Google AdSense. Third-party vendors, including Google, use cookies to serve ads based on your earlier visits to this site and other websites.</p>
      <ul>
        <li>Google&apos;s use of advertising cookies lets it and its partners serve ads to you based on your visits to this site and/or other sites on the Internet.</li>
        <li>You can opt out of personalised advertising in <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">Google Ads Settings</a>, or opt out of some third-party vendors&apos; cookies at <a href="https://www.aboutads.info/choices" target="_blank" rel="noreferrer">aboutads.info</a>.</li>
        <li>Learn how Google uses data from sites that use its services at <a href="https://policies.google.com/technologies/partner-sites" target="_blank" rel="noreferrer">policies.google.com/technologies/partner-sites</a>.</li>
        <li>Visitors from the EEA, the UK and Switzerland are asked for consent before cookies are used for personalised ads, through Google&apos;s certified consent message. You can change your choice at any time from the privacy link that message adds to the page.</li>
      </ul>
      <h2>Cookies</h2>
      <p>We use cookies and local storage for: remembering your light/dark theme choice (local storage, stays on your device), analytics (Google Analytics) and ads (Google AdSense). You can block or delete cookies in your browser settings; the site still works without them.</p>
      <h2>Repo submissions and orders</h2>
      <p>When you submit a repository or place a feature order, we store the repo link, the name and contact you give us, and the order status. We use it only to review, feature and list your project and to contact you about it. Payments are handled by PayPal; we never see your card details.</p>
      <h2>YouTube and Google API data</h2>
      <p>Our internal publishing dashboard uses the YouTube Data API to upload and schedule our own short videos to our own YouTube channel. It is used only by the git.mate team on the git.mate channel, never on behalf of other users.</p>
      <ul>
        <li>Scopes: <code>youtube.upload</code> (upload our videos) and <code>youtube.readonly</code> (read our channel name and id).</li>
        <li>We store one OAuth refresh token and our channel id in our private database, only to keep uploading on schedule. We do not store any other Google user data.</li>
        <li>We do not share, sell or transfer Google user data to anyone, and we do not use it for advertising.</li>
        <li>Our use of information received from Google APIs adheres to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements.</li>
        <li>We use YouTube API Services, so the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">YouTube Terms of Service</a> and the <a href="https://policies.google.com/privacy" target="_blank" rel="noreferrer">Google Privacy Policy</a> also apply.</li>
        <li>You can revoke our access at any time at <a href="https://myaccount.google.com/permissions" target="_blank" rel="noreferrer">myaccount.google.com/permissions</a>. When access is revoked or disconnected in our dashboard, we delete the stored token.</li>
      </ul>
      <h2>Children</h2>
      <p>git.mate is not aimed at children under 13 and we do not knowingly collect their personal data.</p>
      <h2>Your rights and deleting your data</h2>
      <p>You can ask us to show, correct or delete the personal data you gave us. {mail ? <>Email <a href={`mailto:${mail}`}>{mail}</a> or send</> : "Send"} us a DM on Instagram <a href="https://www.instagram.com/git.mate" target="_blank" rel="noreferrer">@git.mate</a> and we will act within 30 days. More options are on the <Link href="/contact">contact page</Link>.</p>
      <h2>Changes</h2>
      <p>If we change this policy, we update the date at the top of this page.</p>
    </Legal>
  );
}
