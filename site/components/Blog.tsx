import Link from "next/link";
import type { Post } from "@/lib/blog";
import { readMin } from "@/lib/blog";
import type { PostCard } from "@/lib/blogk";
import { Img, okImg } from "./BlogTile";
export { Cover, PostTile } from "./BlogTile";
export { day } from "@/lib/blogk";
import type { Repo } from "@/lib/types";
import { k, owner } from "@/lib/format";
import { Av, Icon } from "./ui";

export function toCard(p: Post, by: Map<string, Repo>): PostCard {
  const rs = p.repos.map((s) => by.get(s)).filter(Boolean) as Repo[];
  const covers = [p.cover, ...rs.map((r) => r.cover)].filter(okImg) as string[];
  return { slug: p.slug, kind: p.kind, title: p.title, description: p.description, date: p.publishedAt, min: readMin(p), covers: [...new Set(covers)].slice(0, p.kind === "repo" || p.kind === "guide" ? 1 : 3), tag: p.tags[0] || "" };
}
export function RepoBox({ r }: { r: Repo }) {
  return (
    <div className="brepo">
      <Link href={`/r/${r.slug}`} className="bri">
        <span className="brim">{okImg(r.cover) ? <Img src={r.cover} w={384} /> : null}</span>
        <span className="brt"><span className="brn"><Av r={r} /><b>{r.name}</b><small>@{owner(r.repo)}</small></span>
          <span className="brh">{r.hook || r.about}</span>
          <span className="brs mono">★ {k(r.gh?.stars)} · <Icon n="fork" s={11} /> {k(r.gh?.forks)}{r.platforms.length ? " · " + r.platforms.slice(0, 3).join(", ") : ""}</span></span>
      </Link>
      <div className="bra"><Link className="btn sm" href={`/r/${r.slug}`}>Get the app</Link><a className="btn sm g" href={`https://github.com/${r.repo}`} target="_blank" rel="noopener"><Icon n="gh" s={14} /> GitHub</a>{r.reelUrl && <a className="btn sm g" href={r.reelUrl} target="_blank" rel="noopener"><Icon n="play" s={13} /> Reel</a>}</div>
    </div>
  );
}
export function Cta({ ig }: { ig: string }) {
  return (
    <aside className="bcta">
      <div><b>Built something people should see?</b><p>Send us your GitHub repo. We make a 3D reel for {`@${ig}`} and give it a page on git.mate.</p></div>
      <div className="bra"><Link className="btn sm" href="/feature">Get featured</Link><a className="btn sm g" href={`https://instagram.com/${ig}`} target="_blank" rel="noopener"><Icon n="ig" s={14} /> Follow</a></div>
    </aside>
  );
}
