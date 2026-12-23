// Launch lock: until OPENS_AT the home page is the countdown and the rest of the shop window is closed.
// Listing pages (/r/...), the blog, privacy and terms stay open because our DMs, comments and Shorts link to them.
// It opens by itself at that second (middleware checks the clock), nobody has to press anything.
export const OPENS_AT = "2026-12-25T14:30:00.000Z"; // Friday 25 December, 8:00 PM IST = 9:30 AM New York
export const isLocked = (now = Date.now()) => now < Date.parse(OPENS_AT);
export const SOON = "/soon";
