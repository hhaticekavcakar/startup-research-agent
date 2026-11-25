import type { ResearchRequest } from "@/lib/research/types";

/**
 * The research a signed-out visitor wanted to start. Kept in memory only, so
 * the idea is still in the form after signing in. Cleared when a run starts.
 */
let pending: ResearchRequest | null = null;

export function setPendingRequest(request: ResearchRequest | null): void {
  pending = request;
}

export function getPendingRequest(): ResearchRequest | null {
  return pending;
}
