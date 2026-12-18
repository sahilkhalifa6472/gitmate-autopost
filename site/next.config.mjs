/** @type {import('next').NextConfig} */
const noindex = [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }];
export default {
  poweredByHeader: false,
  outputFileTracingIncludes: { "/cv/[slug]": ["./lib/fonts/**"] },
  async headers() {
    return [
      { source: "/sahil-admin", headers: noindex },
      { source: "/sahil-admin/:path*", headers: noindex },
      { source: "/api/:path*", headers: noindex },
    ];
  },
};
