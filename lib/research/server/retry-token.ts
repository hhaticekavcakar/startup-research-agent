import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { gunzipSync, gzipSync } from "node:zlib";

import { MAX_SOURCES_DEEP as MAX_SOURCES } from "../../ai/sources";
import type { GroundedSource } from "../../ai/types";
import type { CompetitorResearchResult, ResearchRequest, ResearchStep, RetryAgent } from "../types";
import { validateResearchRequest } from "../validation";

/**
 * Signed "retry tokens".
 *
 * When the web search worked but the model call failed, the failed agent's
 * search results go back to the browser inside a token. The browser sends it
 * back to re-run ONLY the model step (no new search, no search credits).
 *
 * The token is signed (HMAC-SHA256) so the browser cannot add sources of its
 * own: source links may only ever come from a real search, signed by us. It
 * also expires, and names the agent it is valid for.
 *
 * A failed model-only step (SWOT, interview questions, feasibility) works the
 * same way, but its token holds the finished report the step reads.
 *
 * The signing key is RETRY_SIGNING_SECRET (16+ characters). Without it:
 *  - development: a random per-process key is used (fine for one local server),
 *  - production: no tokens are issued (the retry button is simply not shown),
 *    because a per-process key would break across serverless instances.
 */

const TOKEN_TTL_MS = 10 * 60 * 1000;
/** Longest token accepted back. A real Deep report makes a step token of about 20,000 characters. */
const MAX_TOKEN_CHARS = 200_000;

let devSecret: string | undefined;

function getSecret(): string | null {
  const configured = process.env.RETRY_SIGNING_SECRET?.trim();
  if (configured && configured.length >= 16) return configured;
  if (process.env.NODE_ENV === "production") return null;
  devSecret ??= randomBytes(32).toString("hex");
  return devSecret;
}

interface TokenPayload {
  v: 1;
  agent: RetryAgent;
  request: ResearchRequest;
  sources: GroundedSource[];
  exp: number;
}

const sign = (secret: string, body: string) =>
  createHmac("sha256", secret).update(body).digest("base64url");

/** The token's body when its signature is ours, else null. */
function signedBody(token: unknown, signer: (body: string) => string): string | null {
  if (typeof token !== "string" || token.length > MAX_TOKEN_CHARS) return null;
  const [body, signature, ...rest] = token.split(".");
  if (!body || !signature || rest.length > 0) return null;
  const expected = Buffer.from(signer(body));
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given) ? body : null;
}

/** Returns a signed token, or null when retry is unavailable (no key, no search results). */
export function issueRetryToken(
  agent: RetryAgent,
  request: ResearchRequest,
  sources: GroundedSource[] | undefined,
  now = Date.now(),
): string | null {
  const secret = getSecret();
  if (!secret || !sources || sources.length === 0) return null;
  const payload: TokenPayload = {
    v: 1,
    agent,
    request,
    sources: sources.slice(0, MAX_SOURCES),
    exp: now + TOKEN_TTL_MS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(secret, body)}`;
}

function isSource(value: unknown): value is GroundedSource {
  if (typeof value !== "object" || value === null) return false;
  const s = value as Record<string, unknown>;
  if (typeof s.id !== "string" || typeof s.title !== "string") return false;
  if (typeof s.domain !== "string" || typeof s.url !== "string") return false;
  if (s.snippet !== undefined && typeof s.snippet !== "string") return false;
  try {
    const protocol = new URL(s.url).protocol;
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

/** The request and search results inside a valid token for `agent`, or null (bad, expired, other agent). */
export function verifyRetryToken(
  token: unknown,
  agent: RetryAgent,
  now = Date.now(),
): { request: ResearchRequest; sources: GroundedSource[] } | null {
  const secret = getSecret();
  if (!secret) return null;
  const body = signedBody(token, (text) => sign(secret, text));
  if (!body) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
    if (payload.v !== 1 || payload.agent !== agent || !(payload.exp > now)) return null;
    if (!Array.isArray(payload.sources) || !payload.sources.every(isSource)) return null;
    if (payload.sources.length === 0 || payload.sources.length > MAX_SOURCES) return null;
    const { data } = validateResearchRequest(payload.request);
    if (!data) return null;
    return { request: data, sources: payload.sources };
  } catch {
    return null;
  }
}

interface StepTokenPayload {
  v: 1;
  step: ResearchStep;
  report: CompetitorResearchResult;
  exp: number;
}

/** Signed apart from agent tokens, so neither kind is ever accepted as the other. */
const signStep = (secret: string, body: string) => sign(secret, `step:${body}`);

/** A token to run one model-only step of `report` again, or null when retry is unavailable. */
export function issueStepToken(
  step: ResearchStep,
  report: CompetitorResearchResult,
  now = Date.now(),
): string | null {
  const secret = getSecret();
  if (!secret) return null;
  const payload: StepTokenPayload = { v: 1, step, report, exp: now + TOKEN_TTL_MS };
  const body = gzipSync(JSON.stringify(payload)).toString("base64url");
  const token = `${body}.${signStep(secret, body)}`;
  return token.length <= MAX_TOKEN_CHARS ? token : null;
}

/** The report inside a valid token for `step`, or null (bad, expired, other step). */
export function verifyStepToken(
  token: unknown,
  step: ResearchStep,
  now = Date.now(),
): CompetitorResearchResult | null {
  const secret = getSecret();
  if (!secret) return null;
  // Unpacked only after the signature is checked: it is text we packed ourselves.
  const body = signedBody(token, (text) => signStep(secret, text));
  if (!body) return null;
  try {
    const payload = JSON.parse(gunzipSync(Buffer.from(body, "base64url")).toString("utf8")) as StepTokenPayload;
    return payload.v === 1 && payload.step === step && payload.exp > now ? payload.report : null;
  } catch {
    return null;
  }
}
