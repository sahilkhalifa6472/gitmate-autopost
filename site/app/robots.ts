import type { MetadataRoute } from "next";
import { SITE } from "@/lib/url";

// Private paths are not listed here (listing them would advertise them); they send noindex instead.
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/thanks/"] }], sitemap: `${SITE}/sitemap.xml`, host: SITE };
}
