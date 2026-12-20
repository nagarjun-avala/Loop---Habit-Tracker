import type { MetadataRoute } from "next";

/** Lets browsers install Loop as an app: its own icon, its own window, no browser bar. Served at /manifest.webmanifest. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Loop",
    short_name: "Loop",
    description: "A calm habit tracker.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#2F6B4F",
    theme_color: "#2F6B4F",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
