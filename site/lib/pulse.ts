// Browser side of the visit counter (components/Pulse.tsx sends it, lib/an.ts counts it).
// kinds: p page view, gh GitHub, reel, ig follow, dm, share, pay, copy, out other link, q search, q0 search with no result
export type Ev = [kind: string, key: string];
export const waiting: Ev[] = [];
export function pulse(kind: string, key: string) { if (waiting.length < 40) waiting.push([kind, key.slice(0, 120)]); }
