/** @type {import('next').NextConfig} */
const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }];
export default {
  poweredByHeader: false,
  images: { remotePatterns: [{ protocol: "https", hostname: "**" }], formats: ["image/webp"], minimumCacheTTL: 2678400, imageSizes: [32, 64, 96, 128, 256, 384], deviceSizes: [640, 828, 1080] },
  outputFileTracingIncludes: { "/cv/[slug]": ["./lib/fonts/**"], "/og/[slug]": ["./lib/fonts/**"] },
  async headers() {
    return [
      // basic browser protections on every page (no framing by other sites, no MIME sniffing, no full URL to other sites)
      { source: "/:path*", headers: [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "SAMEORIGIN" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }] },
      { source: "/fonts/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      { source: "/sahil-admin", headers: noindex },
      { source: "/sahil-admin/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
    ];
  },
};
