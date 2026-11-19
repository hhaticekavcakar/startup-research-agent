import { timingSafeEqual } from "node:crypto";

/**
 * Site-wide password (HTTP Basic Auth) used by `proxy.ts`.
 *
 * Purpose: when the site is published on a domain, only the team can use it,
 * so nobody else can spend the free Gemini/Tavily quota.
 * Enabled only when SITE_USERNAME and SITE_PASSWORD are both set.
 * Pure helpers (no Next.js imports) so they can be tested without a server.
 */

export interface SiteCredentials {
  username: string;
  password: string;
}

/** Reads credentials from env; null means protection is disabled. */
export function readSiteCredentials(env: Record<string, string | undefined>): SiteCredentials | null {
  const username = env.SITE_USERNAME?.trim();
  const password = env.SITE_PASSWORD;
  if (!username || !password) return null;
  return { username, password };
}

/** Constant-time string comparison (avoids leaking length/prefix via timing). */
function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, "utf8");
  const right = Buffer.from(b, "utf8");
  // Compare against itself when lengths differ so the time stays similar.
  if (left.length !== right.length) {
    timingSafeEqual(left, left);
    return false;
  }
  return timingSafeEqual(left, right);
}

/** True when the `Authorization: Basic ...` header matches the credentials. */
export function isAuthorized(header: string | null, expected: SiteCredentials): boolean {
  if (!header) return false;
  const match = /^Basic\s+([A-Za-z0-9+/=]+)\s*$/i.exec(header);
  if (!match) return false;

  const decoded = Buffer.from(match[1], "base64").toString("utf8");
  const separator = decoded.indexOf(":");
  if (separator < 0) return false;

  const userOk = safeEqual(decoded.slice(0, separator), expected.username);
  const passOk = safeEqual(decoded.slice(separator + 1), expected.password);
  return userOk && passOk;
}
