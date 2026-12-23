import type { ReactNode } from "react";
import "./admin.css";
// Owner-only area: never indexed or followed by search engines (meta tag + X-Robots-Tag header in next.config).
export const metadata = { title: "Admin", robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } } };
export default function AdminLayout({ children }: { children: ReactNode }) { return children; }
