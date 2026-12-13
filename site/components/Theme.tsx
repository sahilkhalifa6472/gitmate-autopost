"use client";
import { useEffect, useState } from "react";
import { I } from "./icons";

// light / dark switch: saved in localStorage "gm-theme"; empty = follow the phone/PC setting
export function ThemeToggle() {
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => {
    const s = document.documentElement.dataset.theme;
    setDark(s ? s === "dark" : matchMedia("(prefers-color-scheme: dark)").matches);
  }, []);
  const flip = () => {
    const d = !dark; setDark(d);
    document.documentElement.dataset.theme = d ? "dark" : "light";
    try { localStorage.setItem("gm-theme", d ? "dark" : "light"); } catch {}
    const m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", d ? "#060606" : "#fbfbf9");
  };
  return <button type="button" className="ib thm" aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} onClick={flip}><svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: I[dark ? "sun" : "moon"] }} /></button>;
}
