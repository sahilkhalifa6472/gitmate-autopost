// Search engine helpers: page titles/descriptions built from repo data + schema.org JSON-LD.
import type { Collection, Repo } from "./types";
import { k } from "./format";
import { SITE } from "./url";

export const SITE_NAME = "git.mate";
export const abs = (u: string) => (/^https?:\/\//.test(u) ? u : `${SITE}${u.startsWith("/") ? "" : "/"}${u}`);
const clean = (s?: string) => (s || "").replace(/[\u{1F000}-\u{1FFFF}\u2600-\u27BF]/gu, "").replace(/\s+/g, " ").trim();
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).replace(/[\s,.;:–-]+\S*$/, "").trimEnd() + "…" : s);
// mostly Latin text? (some GitHub descriptions are Chinese/Turkish first; English reads better in results)
const latin = (s: string) => s.length > 0 && (s.match(/[A-Za-z]/g)?.length || 0) / s.length > 0.5;
const sentence = (s: string) => (s && !/[.!?…]$/.test(s) ? s + "." : s);

// "Syncthing: free Dropbox alternative" (never "Syncthing: Syncthing: ...", never just "OpenUI: OpenUI")
export function repoTitle(r: Repo) {
  const name = clean(r.name) || r.slug;
  const hook = clean(r.hook);
  const about = clean(r.about);
  let t: string;
  if (hook && hook.toLowerCase() !== name.toLowerCase()) t = hook.toLowerCase().startsWith(name.toLowerCase()) ? hook : `${name}: ${hook}`;
  else if (about && latin(about) && about.length <= 60) t = `${name}: ${about.replace(/[.!]$/, "")}`;
  else t = `${name}: free open-source ${r.category && r.category !== "Other" ? r.category.toLowerCase() : "app"}`;
  t = cut(t, 62);
  return t.length < 36 ? `${t} | Free & open source` : t;
}

// ~155 chars: what it is, who it runs on, proof (stars), what the page gives
export function repoDescription(r: Repo) {
  const about = clean(r.about), hook = clean(r.hook), problem = clean(r.problem);
  const lead = latin(about) ? about : latin(problem) ? problem : hook || `${r.name} on GitHub`;
  const plat = r.platforms?.length ? ` for ${r.platforms.slice(0, 4).join(", ")}` : "";
  const stars = r.gh?.stars ? `, ★${k(r.gh.stars)} on GitHub` : "";
  // whole sentences while they fit; a long first sentence gets a shorter tail before it is ever cut
  const sents = sentence(lead).match(/[^.!?…]+[.!?…]+/g) || [sentence(lead)];
  const tails = [` Free & open source${plat}${stars}. Screenshots, features and install steps.`, ` Free & open source${stars}.`, ""];
  for (const tail of tails) {
    let text = "";
    for (const sn of sents) { if ((text + sn).trim().length > 158 - tail.length) break; text = (text + sn).trim(); }
    if (text) return text + tail;
  }
  return cut(sentence(lead), 150);
}

export function repoKeywords(r: Repo) {
  return [...new Set([r.name, `${r.name} github`, r.repo, r.category, ...(r.gh?.topics || []).slice(0, 8), "open source", "free app", ...r.platforms.map((p) => `${p} app`)].filter(Boolean))];
}

const OS: Record<string, string> = { Windows: "Windows", Mac: "macOS", Linux: "Linux", Android: "Android", iOS: "iOS", "Android TV": "Android TV", Web: "Web browser", CLI: "Windows, macOS, Linux" };
const CAT = (c: string) => {
  const s = c.toLowerCase();
  if (/game/.test(s)) return "GameApplication";
  if (/dev|code|cli|ai|agent|program|terminal|api/.test(s)) return "DeveloperApplication";
  if (/media|video|music|audio|photo|stream/.test(s)) return "MultimediaApplication";
  if (/secur|privacy|vpn|password/.test(s)) return "SecurityApplication";
  if (/design|draw|3d|art/.test(s)) return "DesignApplication";
  if (/system|util|file|sync|backup|disk/.test(s)) return "UtilitiesApplication";
  return "BusinessApplication";
};

export const orgLd = (ig = "git.mate") => ({
  "@type": "Organization", "@id": `${SITE}/#org`, name: SITE_NAME, url: SITE, logo: abs("/icon.png"),
  sameAs: [`https://www.instagram.com/${ig}`, "https://www.youtube.com/@gitmatedev", "https://x.com/gitmate_site"],
});

export const siteLd = (ig?: string) => ({
  "@context": "https://schema.org",
  "@graph": [
    orgLd(ig),
    {
      "@type": "WebSite", "@id": `${SITE}/#website`, name: SITE_NAME, alternateName: ["gitmate", "git mate"], url: SITE, publisher: { "@id": `${SITE}/#org` }, inLanguage: "en",
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE}/search?q={search_term_string}` }, "query-input": "required name=search_term_string" },
    },
  ],
});

const crumbs = (items: [string, string][]) => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: abs(url) })),
});

export function repoLd(r: Repo) {
  const url = abs(`/r/${r.slug}`);
  const os = [...new Set(r.platforms.map((p) => OS[p] || p))].join(", ");
  const images = [...new Set([r.cover, ...r.images].filter((u) => u && !/\.(mp4|webm|mov)(\?|#|$)/i.test(u)))].slice(0, 6).map(abs);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "SoftwareApplication", "@id": `${url}#app`, name: r.name, url, description: clean(r.about) || clean(r.hook),
        applicationCategory: CAT(r.category || ""), ...(os ? { operatingSystem: os } : {}),
        ...(images.length ? { image: images, screenshot: images } : {}),
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        isAccessibleForFree: true, license: r.gh?.license ? `https://spdx.org/licenses/${r.gh.license}` : undefined,
        ...(r.gh?.version ? { softwareVersion: r.gh.version } : {}),
        ...(r.gh?.pushedAt ? { dateModified: r.gh.pushedAt } : {}),
        ...(r.gh?.createdAt ? { datePublished: r.gh.createdAt } : {}),
        ...(r.features?.length ? { featureList: r.features.slice(0, 10) } : {}),
        ...(r.gh?.topics?.length ? { keywords: r.gh.topics.join(", ") } : {}),
        author: { "@type": "Person", name: r.repo.split("/")[0], url: `https://github.com/${r.repo.split("/")[0]}` },
        sameAs: [`https://github.com/${r.repo}`, ...(r.gh?.homepage ? [r.gh.homepage] : [])],
      },
      {
        "@type": "WebPage", "@id": url, url, name: repoTitle(r), isPartOf: { "@id": `${SITE}/#website` }, about: { "@id": `${url}#app` },
        primaryImageOfPage: abs(r.art?.og || r.cover), datePublished: r.addedAt || undefined, dateModified: r.ghAt || r.addedAt || undefined,
      },
      crumbs([["git.mate", "/"], [r.category && r.category !== "Other" ? r.category : "Apps", r.category && r.category !== "Other" ? `/search?c=${encodeURIComponent(r.category)}` : "/explore"], [r.name, `/r/${r.slug}`]]),
    ],
  };
}

export function collectionLd(c: Collection & { items: Repo[] }) {
  const url = abs(`/c/${c.id}`);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage", "@id": url, url, name: c.title, description: c.blurb, isPartOf: { "@id": `${SITE}/#website` },
        mainEntity: { "@type": "ItemList", numberOfItems: c.items.length, itemListElement: c.items.map((r, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/r/${r.slug}`), name: r.name })) },
      },
      crumbs([["git.mate", "/"], ["Collections", "/collections"], [c.title, `/c/${c.id}`]]),
    ],
  };
}

export const listLd = (name: string, path: string, repos: Repo[]) => ({
  "@context": "https://schema.org", "@type": "ItemList", name, url: abs(path),
  itemListElement: repos.slice(0, 50).map((r, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/r/${r.slug}`), name: r.name })),
});

// <script type="application/ld+json"> with "<" escaped so text from READMEs can't close the tag
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
