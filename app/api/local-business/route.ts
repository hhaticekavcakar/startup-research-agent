import { runLocalBusinessResearch } from "@/lib/research/agents/local/run";
import { isDeveloperEmail } from "@/lib/auth/developers";
import { consumeResearchCredit, refundResearchCredit } from "@/lib/history/quota";
import { pick } from "@/lib/i18n";
import { validateLocalRequest, type LocalBusinessResult } from "@/lib/research/local-business";
import { BOSTANLI_DEMO } from "@/lib/research/local-business-demo";
import { createModel } from "@/lib/research/providers/gemini-provider";
import { errorBody, isResearchError } from "@/lib/research/server/errors";
import { checkRateLimit, clientKey } from "@/lib/research/server/rate-limit";
import type { ResearchErrorCode } from "@/lib/research/types";
import { isAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient, getSessionUser } from "@/lib/supabase/server";

/**
 * POST /api/local-business — local business research (Week 5).
 *
 * Live (RESEARCH_PROVIDER=gemini, or ?mode=live): 3 web searches + 2 model
 * calls, uses one research credit of a signed-in user (refunded if it fails).
 * Demo (default without a provider, or ?mode=demo): the Bostanlı example, no
 * search, no credit.
 */
export async function POST(request: Request) {
  const startedAt = Date.now();
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(errorBody("INVALID_JSON"), { status: 400 });
  }

  const { data, fieldErrors } = validateLocalRequest(body);
  if (!data) {
    const lang = (body as { language?: unknown } | null)?.language === "en" ? "en" : "tr";
    return Response.json({ ...errorBody("INVALID_REQUEST", {}, lang), fieldErrors }, { status: 400 });
  }
  const lang = data.language ?? "tr";

  const modeParam = new URL(request.url).searchParams.get("mode");
  const live = modeParam === "live" || (modeParam !== "demo" && (process.env.RESEARCH_PROVIDER ?? "mock") !== "mock");

  if (!live) {
    await new Promise((resolve) => setTimeout(resolve, 900));
    const demo: LocalBusinessResult = { ...BOSTANLI_DEMO, generatedAt: new Date().toISOString() };
    console.info(`[local] mode=demo status=200 durationMs=${Date.now() - startedAt}`);
    return Response.json(demo);
  }

  // Signed-in users only when accounts are on; one research credit (developers: unlimited).
  let usageId: number | null = null;
  if (isAuthEnabled()) {
    const supabase = await createSupabaseServerClient();
    const user = await getSessionUser(supabase);
    if (!user || !supabase) return Response.json(errorBody("AUTH_REQUIRED", {}, lang), { status: 401 });
    const limit = checkRateLimit(clientKey(request.headers));
    if (!limit.allowed) {
      return Response.json(errorBody("RATE_LIMITED", {}, lang), {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      });
    }
    if (!isDeveloperEmail(user.email)) {
      let credit;
      try {
        credit = await consumeResearchCredit(supabase);
      } catch (err) {
        console.error("[local][quota]", err instanceof Error ? err.message : err);
        return Response.json(errorBody("AUTH_UNAVAILABLE", {}, lang), { status: 503 });
      }
      if (!credit.allowed) {
        return Response.json(errorBody("RESEARCH_LIMIT_REACHED", { quota: credit.quota }, lang), { status: 403 });
      }
      usageId = credit.usageId;
    }
  }

  try {
    const result = await runLocalBusinessResearch(data, createModel());
    console.info(
      `[local] mode=live status=200 rivals=${result.rivals.length} supports=${result.supports.length} sources=${result.sources.length} durationMs=${Date.now() - startedAt}`,
    );
    return Response.json(result);
  } catch (err) {
    const known = isResearchError(err) ? err : null;
    const code: ResearchErrorCode = known?.code ?? "INTERNAL_ERROR";
    const refunded = usageId ? await refundResearchCredit(usageId) : false;
    console.warn(`[local] mode=live code=${code} refunded=${usageId ? refunded : "-"} durationMs=${Date.now() - startedAt}`);
    if (!known) console.error("Local business research failed:", err);
    return Response.json(
      known ? errorBody(code, {}, lang) : { error: pick(lang, "Beklenmeyen bir hata oldu.", "Something went wrong."), code },
      { status: known?.httpStatus ?? 500 },
    );
  }
}
