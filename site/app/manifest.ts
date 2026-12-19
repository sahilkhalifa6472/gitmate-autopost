import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "git.mate · Free open-source apps, picked by hand",
    short_name: "git.mate",
    description: "Hand-picked open-source apps from the @git.mate reels, with real screenshots, live GitHub stats and install steps.",
    start_url: "/",
    display: "standalone",
    background_color: "#060606",
    theme_color: "#060606",
    icons: [{ src: "/icon.png", sizes: "512x512", type: "image/png" }, { src: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  };
}
