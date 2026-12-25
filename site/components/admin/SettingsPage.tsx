"use client";
import { useState } from "react";
import type { Settings } from "@/lib/types";
import { UPI_ID } from "@/lib/upi-id";
import { Box, Head, post, Switch, when, type Shared } from "./kit";

const toLocal = (iso: string) => { const d = new Date(iso); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };

export default function SettingsPage({ d, reload, flash, setDirty }: Shared & { setDirty: (v: boolean) => void }) {
  const [s, setS] = useState<Settings>(d.settings); const [changed, setChanged] = useState(false); const [busy, setBusy] = useState(false);
  const set = (p: Partial<Settings>) => { setS((x) => ({ ...x, ...p })); setChanged(true); setDirty(true); };
  const date = (f: "launchAt" | "offerEndsAt") => ({ type: "datetime-local", value: toLocal(s[f]), onChange: (e: React.ChangeEvent<HTMLInputElement>) => { if (e.target.value) set({ [f]: new Date(e.target.value).toISOString() }); } });
  const num = (f: "price" | "regular" | "offerSpots" | "inrRate", step = "1") => ({ type: "number", min: 0, step, inputMode: "decimal" as const, value: s[f] || (f === "inrRate" ? "" : 0), onChange: (e: React.ChangeEvent<HTMLInputElement>) => set({ [f]: +e.target.value }) });
  const india = (s.indiaPay || "").trim(), indiaOk = india && (UPI_ID.test(india) || /^https:\/\//.test(india));
  const ads = (s.adsense || "").trim(), adsOk = /^(?:ca-)?pub-\d{10,20}$/.test(ads);
  async function save() {
    setBusy(true);
    try { const j = await post("/api/admin/settings", s); setS(j.settings); setChanged(false); setDirty(false); flash("Settings saved"); await reload(); } catch (e: any) { flash(e.message); }
    setBusy(false);
  }
  return (
    <>
      <Head title="Settings" sub="Launch, prices and payments" />
      <div className="ad-set">
        <Box title="Website">
          <Switch title="Site is live" hint={d.locked ? `The countdown stays until ${when(d.opensAt)} even when this is on` : "Off = the home page shows a teaser"} on={s.mode === "live"} set={(v) => set({ mode: v ? "live" : "teaser" })} />
          {s.mode !== "live" && <label className="ad-f"><b>Teaser countdown ends</b><input {...date("launchAt")} /></label>}
          <label className="ad-f"><b>Instagram handle</b><input value={s.instagram} onChange={(e) => set({ instagram: e.target.value })} autoCapitalize="off" /></label>
          <label className="ad-f"><b>Contact email</b><small>Shown on the Contact, About and Privacy pages</small><input type="email" value={s.contactEmail || ""} onChange={(e) => set({ contactEmail: e.target.value })} placeholder="you@email.com" /></label>
        </Box>
        <Box title="Ads" hint={adsOk ? "The AdSense code and /ads.txt are on the site" : "Empty = no ads on the site"}>
          <label className="ad-f"><b>AdSense publisher ID</b><small>From your AdSense account</small><input value={s.adsense || ""} onChange={(e) => set({ adsense: e.target.value })} placeholder="ca-pub-1234567890123456" autoCapitalize="off" /></label>
          {ads && !adsOk && <p className="ad-note bad">This must look like ca-pub-1234567890123456</p>}
        </Box>
        <Box title="Price">
          <div className="ad-two">
            <label className="ad-f"><b>Launch price ($)</b><input {...num("price")} /></label>
            <label className="ad-f"><b>Regular price ($)</b><small>Crossed out during launch</small><input {...num("regular")} /></label>
            <label className="ad-f"><b>Launch price ends</b><input {...date("offerEndsAt")} /></label>
            <label className="ad-f"><b>Or after this many paid orders</b><small>0 = no limit</small><input {...num("offerSpots")} /></label>
          </div>
          <Switch title="Buy 1, get 1 free" hint="The order form asks for a 2nd repo" on={s.bogo} set={(v) => set({ bogo: v })} />
        </Box>
        <Box title="Payment from India" hint={indiaOk && s.inrRate ? `Buyers see ₹${Math.round(s.price * s.inrRate)} for $${s.price}` : "Hidden on the site until both fields are filled"}>
          <label className="ad-f"><b>UPI ID or Razorpay link</b><small>A UPI ID shows a QR with the exact amount</small><input value={s.indiaPay || ""} onChange={(e) => set({ indiaPay: e.target.value })} placeholder="yourname@bank" autoCapitalize="off" /></label>
          {india && !indiaOk && <p className="ad-note bad">This must look like name@bank, or start with https://</p>}
          <label className="ad-f"><b>Rupees for $1</b><input {...num("inrRate", "0.01")} placeholder="0" /></label>
        </Box>
        <Box title="Payment from everywhere else">
          <label className="ad-f"><b>PayPal email</b><small>{d.paypal ? `Empty = ${d.paypal} from your dashboard` : "The Pay button opens PayPal with the amount and order code"}</small><input type="email" value={s.paypalEmail || ""} onChange={(e) => set({ paypalEmail: e.target.value })} placeholder={d.paypal || "you@email.com"} /></label>
          <label className="ad-f"><b>Other payment link</b><small>Optional. Used instead of PayPal when filled</small><input value={s.payLink} onChange={(e) => set({ payLink: e.target.value })} placeholder="https://" autoCapitalize="off" /></label>
        </Box>
      </div>
      {changed && <div className="ad-save"><span>You have unsaved changes</span><button className="ad-btn" disabled={busy} onClick={() => { setS(d.settings); setChanged(false); setDirty(false); }}>Undo</button><button className="ad-btn main" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button></div>}
    </>
  );
}
