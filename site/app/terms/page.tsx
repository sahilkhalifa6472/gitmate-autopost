import { Legal } from "@/components/legal";
export const metadata = { title: "Terms of Service", alternates: { canonical: "/terms" } };

export default function Terms() {
  return (
    <Legal title="Terms of Service">
      <p>By using www.gitmate.site, the @git.mate Instagram page or the Git Mate YouTube channel, you agree to these terms.</p>
      <h2>What we do</h2>
      <p>We showcase free and open-source apps. Every app belongs to its own developers and is licensed under its own license. We link to the original repository; download and use any app at your own risk.</p>
      <h2>Submissions</h2>
      <p>If you submit a repository, you confirm you have the right to share it. We may decline or remove any listing. Paid feature orders are delivered as described on the order page; if we can&apos;t deliver, we refund you.</p>
      <h2>YouTube</h2>
      <p>Our YouTube uploads are made with YouTube API Services. By watching our videos you also agree to the <a href="https://www.youtube.com/t/terms" target="_blank" rel="noreferrer">YouTube Terms of Service</a>.</p>
      <h2>No warranty</h2>
      <p>The site and content are provided &quot;as is&quot;. We are not liable for any loss from using the apps we feature.</p>
      <h2>Contact</h2>
      <p>DM us on Instagram <a href="https://www.instagram.com/git.mate" target="_blank" rel="noreferrer">@git.mate</a>.</p>
    </Legal>
  );
}
