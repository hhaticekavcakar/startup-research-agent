import "server-only";

import { buildSourceList } from "../sources";
import type { GroundedSource } from "../types";

/** Minimal shape we read from Gemini's `groundingMetadata` (SDK types are wider). */
export interface GroundingMetadataLike {
  groundingChunks?: Array<{ web?: { uri?: string; title?: string; domain?: string } }>;
  webSearchQueries?: string[];
  searchEntryPoint?: { renderedContent?: string };
}

/**
 * Turns `groundingMetadata.groundingChunks` (Google Search grounding) into a
 * numbered source list (S1..Sn).
 *
 * Note: URLs are usually Google redirect links
 * (vertexaisearch.cloud.google.com/grounding-api-redirect/...) and `title`
 * is usually the site's domain. They are real and redirect to the site.
 */
export function extractGroundedSources(
  metadata: GroundingMetadataLike | undefined | null,
): GroundedSource[] {
  return buildSourceList(
    (metadata?.groundingChunks ?? []).map((chunk) => ({
      url: chunk?.web?.uri,
      title: chunk?.web?.title,
      // The title is usually the real site's domain; the URL is a Google redirect.
      domain: chunk?.web?.domain || chunk?.web?.title,
    })),
  );
}

export function extractSearchQueries(
  metadata: GroundingMetadataLike | undefined | null,
): string[] {
  return (metadata?.webSearchQueries ?? [])
    .filter((q): q is string => typeof q === "string" && q.trim() !== "")
    .slice(0, 10);
}
