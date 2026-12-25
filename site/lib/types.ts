export type GH = {
  stars: number; forks: number; issues: number; prs: number; commits: number; contributors: number;
  releases: number; version: string; license: string; languages: [string, number][];
  pushedAt: string; createdAt: string; avatar: string; homepage: string; topics: string[]; description: string; branch: string;
  weeks?: number[];       // commits per week, last 52 weeks (GitHub commit_activity)
};
export type Repo = {
  slug: string;            // url id, e.g. "hatchzip"
  repo: string;            // "owner/name"
  name: string;
  hook: string;            // short line on the card, like the reel hook
  about: string;           // one-sentence description
  problem: string;         // the pain the app fixes ("Why we picked it")
  category: string;
  platforms: string[];     // Windows, Mac, Linux, Android, iOS, Android TV, Web, CLI
  ease: number;            // 1 hard .. 5 one-click
  features: string[];
  images: string[];        // screenshot urls (README / our own)
  cover: string;
  icon?: string;
  featured: boolean;       // paid listing
  fromDm: boolean;         // sent to us by DM
  reelUrl?: string;
  reelVideo?: string;      // the reel mp4 (dashboard blob) shown on the page as soon as it is made, before Instagram posts it
  reelViews?: string;
  status: "live" | "draft" | "hidden";
  addedAt: string;
  gh?: GH;
  ghAt?: string;           // last metrics sync
  compare?: { a: string; av: string; b: string; bv: string; pct: number; note: string }; // e.g. WinRAR 380 GB vs HatchZip 200 GB
  tplDesktop?: string;     // template override for this page (empty = site default)
  tplPhone?: string;
  // made ahead of time by scripts/sync.ts and saved in Blob (the site never draws or resizes images itself)
  art?: { cover?: string; coverHash?: string; og?: string; ogHash?: string }; // git.mate-style cover (no screenshot) + 1200x630 link preview
  thumbs?: Record<string, string>; // screenshot url -> our 1080px WebP copy
};
export type OrderRepo = { url: string; name?: string; stars?: number; image?: string; free?: boolean };
export type Order = {
  id: string; repos: OrderRepo[]; email: string; ig: string; note: string;
  status: "unpaid" | "paid" | "approved" | "live" | "rejected";
  amount: number; payRef?: string; createdAt: string; updatedAt: string; log: string[];
};
export type Settings = {
  mode: "teaser" | "live";
  launchAt: string;        // ISO time for the countdown
  offerEndsAt: string;     // ISO time the launch price ends
  price: number; regular: number; bogo: boolean;
  payLink: string;         // PayPal.me / Gumroad / Razorpay link the buyer is sent to
  paypalEmail?: string;    // PayPal email: pay button is built with amount + order code (empty = dashboard's PayPal)
  indiaPay?: string;       // UPI ID or https payment link for buyers in India
  inrRate?: number;        // rupees for 1 dollar, for the UPI amount
  offerSpots: number;      // launch price is for the first N paid orders (0 = no limit)
  spotsLeft?: number;      // worked out in lib/offer.ts, never saved
  instagram: string;
  tplDesktop?: string;     // listing page template on PC
  tplPhone?: string;       // listing page template on phones
  adsense?: string;        // AdSense publisher id "ca-pub-1234567890123456" (empty = no ad code, no ads.txt)
  contactEmail?: string;   // public contact email on /contact, /privacy and /about
};
export type Collection = { id: string; title: string; blurb: string; slugs: string[] };
export const DEFAULT_SETTINGS: Settings = {
  mode: "live", launchAt: "2026-12-27T14:30:00.000Z", offerEndsAt: "2027-01-03T18:29:00.000Z",
  price: 9, regular: 19, bogo: true, offerSpots: 25, payLink: "", instagram: "git.mate", tplDesktop: "classic", tplPhone: "classic", contactEmail: "gitmate72@gmail.com",
};
export const CATEGORIES = ["Files", "Sharing", "TV & media", "Downloads", "Productivity", "Remote access", "Screenshots", "Sync", "Cleanup", "Audio", "AI tools", "Dev tools", "Security", "Design", "Other"];
export const PLATFORMS = ["Windows", "Mac", "Linux", "Android", "iOS", "Android TV", "Web", "CLI"];
