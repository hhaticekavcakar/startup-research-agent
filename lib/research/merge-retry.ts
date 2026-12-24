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
  } else if (retried.agent === "grant" && retried.grant) {
    next = { ...current, grant: retried.grant };
  } else if (retried.agent === "patent" && retried.patent) {
    next = { ...current, patent: retried.patent };
  } else if (retried.agent === "competitor" && retried.competitor) {
    // Competitor fields come from the fresh result; market, grants and patents stay as they were.
    const { market: _m, grant: _g, patent: _p, agentErrors: _e, ...competitor } = retried.competitor;
    void _m;
    void _g;
    void _p;
    void _e;
    next = {
      ...competitor,
      ...(current.market ? { market: current.market } : {}),
      ...(current.grant ? { grant: current.grant } : {}),
      ...(current.patent ? { patent: current.patent } : {}),
      // The SWOT was built before the retry; it stays (its `basedOn` says from what).
      ...(current.analysis ? { analysis: current.analysis } : {}),
      ...(current.analysisError ? { analysisError: current.analysisError } : {}),
      // Deep Analysis interview questions were built before the retry too.
      ...(current.interviewQuestions ? { interviewQuestions: current.interviewQuestions } : {}),
      ...(current.interviewError ? { interviewError: current.interviewError } : {}),
      ...(current.interviewMeta ? { interviewMeta: current.interviewMeta } : {}),
      // So was the feasibility report.
      ...(current.feasibility ? { feasibility: current.feasibility } : {}),
      ...(current.feasibilityError ? { feasibilityError: current.feasibilityError } : {}),
    };
  } else {
    return current;
  }

  const { agentErrors: _old, ...withoutErrors } = next;
  void _old;
  return Object.keys(remaining).length > 0
    ? { ...withoutErrors, agentErrors: remaining }
    : withoutErrors;
}
