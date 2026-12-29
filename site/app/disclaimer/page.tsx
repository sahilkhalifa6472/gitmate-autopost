import Link from "next/link";
import { Legal } from "@/components/legal";
export const metadata = { title: "Disclaimer", description: "git.mate is not affiliated with GitHub or the apps it lists. Read how we handle third-party software, featured listings and ads.", alternates: { canonical: "/disclaimer" } };

export default function Disclaimer() {
  return (
    <Legal title="Disclaimer">
      <h2>Third-party software</h2>
      <p>Every app on git.mate is made and owned by its own developers and is released under its own license. We are not the authors of these apps and we do not host their downloads: links go to the official project pages, mostly on GitHub. Check the license and the project&apos;s own instructions before you install anything, and install software at your own risk.</p>
      <h2>Not affiliated</h2>
      <p>git.mate is an independent project. We are not affiliated with, endorsed by or sponsored by GitHub, Microsoft, Google, Apple or any of the projects we list, unless a page clearly says so. Product names and logos belong to their owners and are used only to identify the projects.</p>
      <h2>Accuracy</h2>
      <p>We write descriptions and install steps with care and refresh GitHub numbers automatically, but projects change quickly. Information may be out of date or contain mistakes. If you spot one, please <Link href="/contact">tell us</Link>.</p>
      <h2>Featured listings and ads</h2>
      <p>Some projects pay to be featured in our reels; those listings are marked as featured. This site may also show ads served by Google AdSense and its partners. We do not choose individual ads and an ad is not a recommendation from us. Paid features and ads never change our editorial picks.</p>
      <h2>No professional advice</h2>
      <p>Content on git.mate is general information about software. It is not legal, security or financial advice.</p>
      <p>See also our <Link href="/terms">Terms of Service</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>
    </Legal>
  );
}
