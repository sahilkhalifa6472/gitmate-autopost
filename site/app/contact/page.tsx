import Link from "next/link";
import { Legal } from "@/components/legal";
import { getSettings } from "@/lib/db";
export const metadata = { title: "Contact", description: "How to reach the git.mate team: suggestions, corrections, removals and business questions.", alternates: { canonical: "/contact" } };

export default async function Contact() {
  const s = await getSettings();
  const mail = s.contactEmail;
  return (
    <Legal title="Contact us">
      <p>We read every message. The fastest way to reach the git.mate team is below.</p>
      <ul>
        {mail && <li><b>Email:</b> <a href={`mailto:${mail}`}>{mail}</a></li>}
        <li><b>Instagram DM:</b> <a href={`https://www.instagram.com/${s.instagram}`} target="_blank" rel="noreferrer">@{s.instagram}</a></li>
        <li><b>X (Twitter):</b> <a href="https://x.com/gitmate_site" target="_blank" rel="noreferrer">@gitmate_site</a></li>
        <li><b>YouTube:</b> <a href="https://www.youtube.com/@gitmatedev" target="_blank" rel="noreferrer">@gitmatedev</a></li>
      </ul>
      <h2>What to contact us about</h2>
      <ul>
        <li><b>Suggest an app:</b> send the GitHub link, or use the <Link href="/submit">submit page</Link>.</li>
        <li><b>Corrections:</b> if something on an app page is wrong or out of date, tell us the page link and what to fix.</li>
        <li><b>Remove a listing:</b> project owners can ask us to remove or change their listing at any time.</li>
        <li><b>Your data:</b> to see or delete data you gave us, see our <Link href="/privacy">privacy policy</Link>.</li>
        <li><b>Business and featuring:</b> see <Link href="/feature">Get featured</Link>, or write to us.</li>
      </ul>
      <p>We usually reply within 2 working days (India time, IST).</p>
    </Legal>
  );
}
