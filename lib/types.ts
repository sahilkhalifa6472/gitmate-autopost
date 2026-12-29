export type Stats = Record<string, number>;

export type Item = {
  id: number;
  title: string;
  caption: string;
  video_url: string;
  cover_offset_ms: number;
  duration_sec?: number;
  slug?: string;
  link?: string;              // repo/link sent in DMs to people who comment the keyword
  post_on?: string;           // YYYY-MM-DD (audience timezone): post only on this day (paid features get a fixed date)
  trend?: boolean;            // made from an owner-shared trend idea: own extra slot at the day's best time, ahead of the backlog
  added_at: string;
  status: "queued" | "posting" | "posted" | "failed" | "skipped";
  force?: boolean;            // "post now" from the dashboard
  tries?: number;
  error?: string;
  pending?: { container_id: string; started_at: string; window: number };
  media_id?: string;
  permalink?: string;
  posted_at?: string;
  window?: number;
  snapshot?: Stats;           // numbers at 12h, used to learn the best time
  latest?: Stats;
  stats_at?: number[];
  counts_at?: string; // due steps whose likes/comments were read while insights were blocked
  blob_deleted?: boolean;
  blob_del_failed_at?: number; // last failed delete of the stored file: tried again a day later, not every 5 min
  stats_failed_at?: number;    // last failed insights read (other than a permission error): tried again 6h later
  // weekly carousel post (photos, 4:5). video_url then holds the first image (for previews).
  kind?: "reel" | "carousel";
  images?: string[];          // 2-10 public JPEG urls, in slide order
  post_min?: number;          // minute of post_on day (audience timezone) to post at. Reels: exact time, see dueTimed in lib/engine.ts
  solo?: boolean;             // timed reel that wants the day for itself: no planned reels on its post_on day
  links?: { title: string; url: string }[]; // carousel / list reel: repos sent as GitHub DM cards to keyword commenters
  // YouTube Shorts copy (lib/youtube.ts)
  yt_title?: string;
  yt_desc?: string;
  yt_id?: string;
  yt_publish_at?: string;
  yt_error?: string;
  yt_tries?: number;
  yt_skip?: boolean;
  yt_force?: boolean;
  yt_thumb?: boolean;          // custom thumbnail (IG cover) set on the Short
  yt_thumb_tries?: number;
  yt_thumb_at?: string;
  yt_thumb_error?: string;         // upload even if posted before yt_config.since
};

export const isCarousel = (it: Pick<Item, "kind">) => it.kind === "carousel";

export type Config = {
  ig_token?: string;
  reply_token?: string; // optional Facebook-Graph (EAA...) token used only for comments/DMs
  reply_token_at?: number;
  ig_user_id?: string;
  username?: string;
  account_type?: string;
  token_refreshed_at?: number;
  token_refresh_failed_at?: number; // last failed IGAA refresh (retry after a day)
  timezone: string;
  windows: [number, number][];
  posts_per_day: number;
  fixed_times?: number[];     // minutes of the day (audience timezone) for the planned slots, set by the weekly study; unset = random times in the best windows
  paused: boolean;
  min_gap_min: number;
  explore: number;
  keep_video_days: number;
};

export type PlanSlot = { min: number; window: number; id?: number; skipped?: boolean; note?: string; trend?: boolean };

export const DEFAULT_CONFIG: Config = {
  timezone: "America/New_York",
  windows: [[7, 9], [9, 11], [11, 13], [13, 15], [15, 17], [17, 19], [19, 21], [21, 23]],
  posts_per_day: 1,
  paused: false,
  min_gap_min: 150,
  explore: 0.25,
  keep_video_days: 7,
};

// Comment-to-DM auto reply (like ManyChat), stored under "ar_config"
export type AutoReplyConfig = {
  enabled: boolean;           // comments -> DM
  dm_enabled: boolean;        // keyword in a DM -> reply with latest links
  keyword: string;            // matched case-insensitively anywhere in the comment
  dm_text: string;            // {username} {link} {title}
  dm_inbox_text: string;      // {username} {links}
  public_replies: string[];   // one is picked per comment
  default_link: string;       // used when a post has no link
  links: Record<string, string>; // media_id -> link (manual overrides from the dashboard)
  days: number;               // Instagram allows a private reply only within 7 days of the comment
  max_per_run: number;
  follow_gate?: boolean;
  gate_text?: string;         // {username} {title}
  follow_text?: string;       // {username} {account}      // ask "send me the link" first and only send it to followers
  reply_all?: boolean;        // answer EVERY comment, not only ones with the keyword
  link_in_comment?: boolean;  // put the repo link in the public reply and skip the DM (when DMs are blocked)
  link_replies?: string[];    // public replies with the link, one picked per comment: {username} {link} {title}
  pin_comment?: boolean;      // post one "repo link" comment on every recent post (pin it in the app)
  pin_text?: string;          // {link} {title}
  last_run_at?: string;
  last_error?: string;
  sent_total?: number;
  webhook_at?: string;        // last Instagram webhook received (cron scans less while webhooks work)
  webhook_token?: string;     // "Verify token" pasted in the Meta app Webhooks section
};

export const DEFAULT_AR: AutoReplyConfig = {
  enabled: false,
  dm_enabled: false,
  keyword: "gitmate",
  dm_text: "Hey {username}! 👋 Here's the link you asked for:\n{link}\n\nFollow @git.mate for 1 useful repo every day 🤝",
  dm_inbox_text: "Hey {username}! 👋 Here are the latest repos from @git.mate:\n{links}\n\nWant a specific one? Just tell me which reel 🙌",
  public_replies: ["Sent it to your DMs 📩", "Check your DMs, mate 🤝", "Link's in your DMs 🔗", "Just DM'd you the link 🚀", "Done! Check your inbox 📬"],
  default_link: "",
  links: {},
  days: 7,
  max_per_run: 15,
  follow_gate: true,
  reply_all: false,
  link_in_comment: false,
  link_replies: [
    "{username} here you go 👉 {link}",
    "{username} here's your link 🔗 {link}",
    "{username} got you 🤝 {link}",
    "{username} this is the one 👉 {link}",
    "{username} link: {link} 🔥 follow @git.mate for 1 repo a day",
    "{username} copy this into your browser 🔗 {link}",
    "{username} enjoy 🚀 {link}",
    "{username} as promised 🙌 {link}",
  ],
  pin_comment: false,
  pin_text: "🔗 Repo link: {link}\n\nCopy it, or comment anything and we'll reply with the link 👇",
};

export type ArEvent = { at: string; kind: "comment" | "dm"; username: string; text: string; media_id?: string; status: "sent" | "failed" | "skipped"; note?: string };
