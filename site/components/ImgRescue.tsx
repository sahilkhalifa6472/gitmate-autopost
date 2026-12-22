"use client";
// No blank covers: when a picture fails to load (the image optimizer refused a link, a GitHub link expired,
// an auto cover could not be drawn), try the original address once, then show the git.mate card instead.
// Runs only in the visitor's browser: no server work.
import { useEffect } from "react";

const FALLBACK = "/opengraph-image.png";

function rescue(img: HTMLImageElement) {
  const step = img.dataset.rescue || "";
  const src = img.getAttribute("src") || "";
  if (!src || step === "2" || src.startsWith(FALLBACK)) return;
  img.removeAttribute("srcset");
  // 1) the optimizer said no (e.g. a redirecting GitHub link): load the original picture directly
  const m = /\/_next\/image\?url=([^&]+)/.exec(src);
  const raw = m ? decodeURIComponent(m[1]) : "";
  if (!step && raw && (raw.startsWith("https://") || /^\/(covers|seed)\//.test(raw))) { img.dataset.rescue = "1"; img.src = raw; return; }
  // 2) still nothing: the blurred backdrop copy and a story icon (initials show under it) just hide, the main picture becomes the git.mate card
  img.dataset.rescue = "2";
  if (img.classList.contains("fit-b") || img.classList.contains("bk") || img.classList.contains("hl-av")) { img.style.visibility = "hidden"; return; }
  img.style.objectFit = "cover";
  img.src = img.dataset.fb || FALLBACK;
}

export default function ImgRescue() {
  useEffect(() => {
    const onError = (e: Event) => { if (e.target instanceof HTMLImageElement) rescue(e.target); };
    document.addEventListener("error", onError, true);
    // pictures that already failed before this script ran
    for (const img of Array.from(document.images)) if (img.complete && img.naturalWidth === 0 && img.getAttribute("src")) rescue(img);
    return () => document.removeEventListener("error", onError, true);
  }, []);
  return null;
}
