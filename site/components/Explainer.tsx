"use client";
import { useRef, useState } from "react";
import { Icon } from "./ui";

// "What is gitmate.site?" video. Only the poster loads with the page; the video file is fetched when someone presses play.
export default function Explainer() {
  const v = useRef<HTMLVideoElement>(null); const [on, setOn] = useState(false);
  const play = () => { setOn(true); v.current?.play().then(() => v.current?.focus()).catch(() => {}); };
  return (
    <div className="svid">
      <video ref={v} src="/soon/explainer.mp4" poster="/soon/explainer.webp" preload="none" playsInline controls={on} tabIndex={on ? 0 : -1} aria-label="What is gitmate.site? Explainer video with captions on screen" />
      {!on && <button type="button" onClick={play} aria-label="Play video: What is gitmate.site?"><span className="svp"><Icon n="play" s={26} /></span><span className="svt"><b>What is gitmate.site?</b><small>1:25</small></span></button>}
    </div>
  );
}
