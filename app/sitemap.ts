import type { MetadataRoute } from "next";

import { CANONICAL_URL, ROUTES } from "@/lib/site";

/** Served at /sitemap.xml: the public pages (the sign-in page is left out). */
export default function sitemap(): MetadataRoute.Sitemap {
  return [ROUTES.home, ROUTES.workspace, ROUTES.shop, ROUTES.privacy, ROUTES.terms].map((route) => ({
    url: new URL(route, CANONICAL_URL).href,
  }));
}
