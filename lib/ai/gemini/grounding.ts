import "server-only";

import type { GroundedSource } from "../types";

/** Max number of grounding sources we keep per research run. */
export const MAX_SOURCES = 10;

/** Minimal shape we read from Gemini's `groundingMetadata` (SDK types are wider). */
export interface GroundingMetadataLike {
  groundingChunks?: Array<{ web?: { uri?: string; title?: string; domain?: string } }>;
  webSearchQueries?: string[];
  searchEntryPoint?: { renderedContent?: string };
}

/**
 * Turns `groundingMetadata.groundingChunks` into a numbered source list
 * (S1..Sn). These are the ONLY URLs that may appear in the API response.
 *
 * Note: URLs are usually Google redirect links
 * (vertexaisearch.cloud.google.com/grounding-api-redirect/...) and `title`
 * is usually the site's domain. They are real and redirect to the site.
 */
export function extractGroundedSources(
  metadata: GroundingMetadataLike | undefined | null,
): GroundedSource[] {
  const sources: GroundedSource[] = [];
  const seen = new Set<string>();

  for (const chunk of metadata?.groundingChunks ?? []) {
    const uri = chunk?.web?.uri?.trim();
    if (!uri) continue;

    let parsed: URL;
    try {
      parsed = new URL(uri);
    } catch {
      continue;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") continue;

    const url = parsed.toString();
    if (seen.has(url)) continue;
    seen.add(url);

    const domain = chunk.web?.domain?.trim() || chunk.web?.title?.trim() || parsed.hostname;
    const title = chunk.web?.title?.trim() || domain;
    sources.push({ id: `S${sources.length + 1}`, title, url, domain });

    if (sources.length >= MAX_SOURCES) break;
  }

  return sources;
}

export function extractSearchQueries(
  metadata: GroundingMetadataLike | undefined | null,
): string[] {
  return (metadata?.webSearchQueries ?? [])
    .filter((q): q is string => typeof q === "string" && q.trim() !== "")
    .slice(0, 10);
}
