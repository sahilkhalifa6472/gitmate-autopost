// gitmate.site opens by itself at this moment (same value as site/lib/launch.ts)
export const SITE_URL = (process.env.SITE_URL || "https://www.gitmate.site").replace(/\/$/, "");
export const OPENS_AT = Date.parse("2026-12-25T14:30:00.000Z"); // Friday 25 Dec 2026, 8:00 PM IST / 9:30 AM New York
export const isOpen = (now = Date.now()) => now >= OPENS_AT;
export const OPEN_CARD = { title: "git.mate is open 🎉", subtitle: "You asked to hear first. Come and take a look around.", url: SITE_URL, button: "Open git.mate" };
