import Link from "next/link";
import { KIND_LABEL, day, type PostCard } from "@/lib/blogk";
import { isGif, px } from "@/lib/format";
import { Icon } from "./ui";

export const okImg = (u?: string) => !!u && !isGif(u);

export function Img({ src, w, eager }: { src: string; w: 384 | 640 | 828; eager?: boolean }) {
  if (src.startsWith("/cv/")) return <img src={px(src, 640)} alt="" loading={eager ? "eager" : "lazy"} decoding="async" />;
  return <><img className="bk" src={px(src, 32, 40)} alt="" aria-hidden loading={eager ? "eager" : "lazy"} /><img src={px(src, w)} alt="" loading={eager ? "eager" : "lazy"} decoding="async" /></>;
}
export function Cover({ c, big, eager }: { c: PostCard; big?: boolean; eager?: boolean }) {
  const w = big ? 828 : 640;
  return (
    <div className={`bcov ${c.covers.length > 1 ? "stack" : ""} k-${c.kind}`}>
      {c.covers.length ? c.covers.map((s, i) => <span key={i} className={`f f${i}`}><Img src={s} w={i ? 384 : w} eager={eager} /></span>) : <span className="f f0 nocov"><Icon n="book" s={40} /></span>}
      {c.kind === "weekly" && <i className="wk">TOP {c.title.match(/Top (\d+)/)?.[1] || ""}<small>of the week</small></i>}
    </div>
  );
}
export function PostTile({ c, big, eager }: { c: PostCard; big?: boolean; eager?: boolean }) {
  return (
    <Link className={`btile ${big ? "lead" : ""}`} href={`/blog/${c.slug}`}>
      <Cover c={c} big={big} eager={eager} />
      <div className="bti">
        <span className="bk2"><b>{KIND_LABEL[c.kind]}</b>{c.tag && c.kind !== "weekly" ? ` · ${c.tag}` : ""}</span>
        <h3>{c.title}</h3>
        {big && <p>{c.description}</p>}
        <span className="bmeta">{day(c.date)} · {c.min} min read</span>
      </div>
    </Link>
  );
}
