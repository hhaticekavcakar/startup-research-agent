import type { MetadataRoute } from "next";

import { CANONICAL_URL } from "@/lib/site";

/** Served at /robots.txt: every page may be indexed, API routes are not pages. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${CANONICAL_URL}/sitemap.xml`,
  };
}
