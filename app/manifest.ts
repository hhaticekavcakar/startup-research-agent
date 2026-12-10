import type { MetadataRoute } from "next";

import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/site";

/**
 * Web app manifest (served at /manifest.webmanifest). The Android app (a Trusted
 * Web Activity built with Bubblewrap, see docs/ANDROID_APK.md) reads its name,
 * colours and icons from here. Icons are rendered from LogoMark.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: SITE_NAME,
    short_name: SITE_NAME,
    description: SITE_DESCRIPTION,
    lang: "tr",
    start_url: "/calisma-alani",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ebe6ff",
    theme_color: "#1a1533",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
