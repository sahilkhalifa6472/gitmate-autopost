/** @type {import('next').NextConfig} */
// basic browser protections on every dashboard page and API (no framing, no MIME sniffing, no full URL to other sites)
const SEC = [{ key: "X-Content-Type-Options", value: "nosniff" }, { key: "X-Frame-Options", value: "DENY" }, { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" }];
export default { poweredByHeader: false, async headers() { return [{ source: "/:path*", headers: SEC }]; } };
