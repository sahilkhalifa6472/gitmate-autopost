// Small, safe markdown -> React renderer for blog posts (no raw HTML is ever injected).
// Blocks: ## h2, ### h3, paragraphs, - / 1. lists, > quote, ``` code, | tables |, ![alt](img), ::repo <slug>, ::cta
// Inline: **bold**, *italic*, `code`, [text](url)
import Link from "next/link";
import type { ReactNode } from "react";
import { px } from "./format";

export const hid = (s: string) => s.toLowerCase().replace(/[`*_[\]()]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
export type Heading = { id: string; text: string; level: 2 | 3 };
const strip = (s: string) => s.replace(/\*\*|`|\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

export function headings(md: string): Heading[] {
  return md.split("\n").map((l) => /^(##|###)\s+(.+)$/.exec(l.trim())).filter(Boolean).map((m) => ({ id: hid(strip(m![2])), text: strip(m![2]), level: m![1].length as 2 | 3 }));
}

function A({ href, children }: { href: string; children: ReactNode }) {
  const safe = /^(https?:\/\/|\/|#|mailto:)/i.test(href) ? href : "#";
  if (safe.startsWith("/") || safe.startsWith("#")) return <Link href={safe}>{children}</Link>;
  return <a href={safe} target="_blank" rel="noopener">{children}</a>;
}

export function inline(s: string, key = "i"): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)\s]+)\))|(\*([^*\s][^*]*)\*)/g;
  let last = 0, m: RegExpExecArray | null, n = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[1]) out.push(<strong key={k}>{inline(m[2], k)}</strong>);
    else if (m[3]) out.push(<code key={k}>{m[4]}</code>);
    else if (m[5]) out.push(<A key={k} href={m[7]}>{inline(m[6], k)}</A>);
    else if (m[8]) out.push(<em key={k}>{m[9]}</em>);
    last = re.lastIndex;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

export function renderMd(md: string, embed: (kind: "repo" | "cta", arg: string, key: string) => ReactNode): ReactNode[] {
  const lines = md.replace(/\r/g, "").split("\n");
  const out: ReactNode[] = [];
  let i = 0, n = 0;
  const key = () => "b" + n++;
  while (i < lines.length) {
    const l = lines[i], t = l.trim();
    if (!t) { i++; continue; }
    if (t.startsWith("```")) {
      const buf: string[] = []; i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) buf.push(lines[i++]);
      i++; out.push(<pre key={key()}><code>{buf.join("\n")}</code></pre>); continue;
    }
    let m: RegExpExecArray | null;
    if ((m = /^::(repo|cta)\s*(.*)$/.exec(t))) { out.push(embed(m[1] as "repo" | "cta", m[2].trim(), key())); i++; continue; }
    if ((m = /^(##|###)\s+(.+)$/.exec(t))) {
      const H = m[1] === "##" ? "h2" : "h3";
      out.push(<H key={key()} id={hid(strip(m[2]))}>{inline(m[2])}</H>); i++; continue;
    }
    if ((m = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(t))) {
      const src = /^(https?:\/\/|\/)/.test(m[2]) ? m[2] : "";
      if (src) out.push(<figure key={key()}><img src={px(src, 1080, 75)} alt={m[1]} loading="lazy" decoding="async" />{m[1] && <figcaption>{m[1]}</figcaption>}</figure>);
      i++; continue;
    }
    if (t.startsWith(">")) {
      const buf: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) buf.push(lines[i++].trim().replace(/^>\s?/, ""));
      out.push(<blockquote key={key()}>{buf.join("\n").split(/\n\s*\n/).map((p, j) => <p key={j}>{inline(p)}</p>)}</blockquote>); continue;
    }
    if (t.startsWith("|") && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1].trim())) {
      const cells = (s: string) => s.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
      const head = cells(t); i += 2; const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith("|")) rows.push(cells(lines[i++]));
      out.push(<div className="tblw" key={key()}><table><thead><tr>{head.map((c, j) => <th key={j}>{inline(c, "h" + j)}</th>)}</tr></thead><tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{inline(c, `c${k}-${j}`)}</td>)}</tr>)}</tbody></table></div>);
      continue;
    }
    if (/^([-*]|\d+\.)\s+/.test(t)) {
      const ordered = /^\d+\./.test(t); const items: string[] = [];
      while (i < lines.length && /^([-*]|\d+\.)\s+/.test(lines[i].trim())) items.push(lines[i++].trim().replace(/^([-*]|\d+\.)\s+/, ""));
      const L = ordered ? "ol" : "ul";
      out.push(<L key={key()}>{items.map((it, j) => <li key={j}>{inline(it, "l" + j)}</li>)}</L>); continue;
    }
    const buf: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{2,3}\s|```|>|::|!\[|[-*]\s|\d+\.\s|\|)/.test(lines[i].trim())) buf.push(lines[i++].trim());
    if (!buf.length) { buf.push(t); i++; }
    out.push(<p key={key()}>{inline(buf.join(" "))}</p>);
  }
  return out;
}
