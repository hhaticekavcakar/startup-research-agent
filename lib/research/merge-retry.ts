import type { CompetitorResearchResult, RetryResponse } from "./types";

/**
 * Puts the fresh result of a retried agent into the result already on screen.
 * The other agent's results stay untouched, and the retried agent's failure is
 * removed from `agentErrors`. Pure, so it can be tested without a browser.
 */
export function mergeRetryResult(
  current: CompetitorResearchResult,
  retried: RetryResponse,
): CompetitorResearchResult {
  const { [retried.agent]: _fixed, ...remaining } = current.agentErrors ?? {};
  void _fixed;

  let next: CompetitorResearchResult = current;
  if (retried.agent === "market" && retried.market) {
    next = { ...current, market: retried.market };
  } else if (retried.agent === "competitor" && retried.competitor) {
    // Competitor fields come from the fresh result; the market stays as it was.
    const { market: _m, agentErrors: _e, ...competitor } = retried.competitor;
    void _m;
    void _e;
    next = { ...competitor, ...(current.market ? { market: current.market } : {}) };
  } else {
    return current;
  }

  const { agentErrors: _old, ...withoutErrors } = next;
  void _old;
  return Object.keys(remaining).length > 0
    ? { ...withoutErrors, agentErrors: remaining }
    : withoutErrors;
}
