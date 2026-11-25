// Runs before every page and API request (Next.js 16 renamed "middleware" to "proxy").
//
// 1. Site-wide password (HTTP Basic Auth): when SITE_USERNAME and SITE_PASSWORD
//    are set (e.g. in Vercel), the browser asks for them; without them nothing
//    can be opened. When they are not set (local development), the site is open.
// 2. Supabase session refresh: when the visitor has a Supabase auth cookie, the
//    session is verified and its cookies refreshed so Route Handlers see a valid
//    user. Visitors without the cookie skip this (no extra network call).
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { isAuthorized, readSiteCredentials } from "./lib/server/basic-auth";
import { getSupabaseConfig, hardenCookieOptions, hasSupabaseAuthCookie } from "./lib/supabase/config";

let warnedOpen = false;

async function refreshSupabaseSession(request: NextRequest): Promise<NextResponse> {
  let response = NextResponse.next({ request });
  const config = getSupabaseConfig();
  if (!config || !hasSupabaseAuthCookie(request.cookies.getAll().map((c) => c.name))) {
    return response;
  }

  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, hardenCookieOptions(options));
        }
      },
    },
  });

  try {
    // getUser() verifies the token with Supabase Auth and refreshes it if needed.
    await supabase.auth.getUser();
  } catch (err) {
    console.warn("[auth] session refresh failed:", err instanceof Error ? err.message : err);
  }
  return response;
}

export async function proxy(request: NextRequest) {
  const credentials = readSiteCredentials(process.env);

  if (!credentials) {
    if (process.env.NODE_ENV === "production" && !warnedOpen) {
      warnedOpen = true;
      console.warn("[site-password] SITE_USERNAME/SITE_PASSWORD not set: the site is OPEN to everyone.");
    }
    return refreshSupabaseSession(request);
  }

  if (isAuthorized(request.headers.get("authorization"), credentials)) {
    return refreshSupabaseSession(request);
  }

  return new NextResponse("Bu siteyi kullanmak için kullanıcı adı ve şifre gerekiyor.", {
    status: 401,
    headers: {
      "WWW-Authenticate": 'Basic realm="Rivalfolio", charset="UTF-8"',
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

export const config = {
  // Everything except Next.js build assets (they contain no data or secrets).
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
