// Site-wide password (HTTP Basic Auth). Next.js 16 renamed "middleware" to "proxy".
// Runs before every page and API request. When SITE_USERNAME and SITE_PASSWORD
// are set (e.g. in Vercel), the browser asks for them; without them nothing
// can be opened, including POST /api/research, so the AI quota stays safe.
// When they are not set (local development), the site is open as before.
import { NextResponse, type NextRequest } from "next/server";

import { isAuthorized, readSiteCredentials } from "./lib/server/basic-auth";

let warnedOpen = false;

export function proxy(request: NextRequest) {
  const credentials = readSiteCredentials(process.env);

  if (!credentials) {
    if (process.env.NODE_ENV === "production" && !warnedOpen) {
      warnedOpen = true;
      console.warn("[site-password] SITE_USERNAME/SITE_PASSWORD not set: the site is OPEN to everyone.");
    }
    return NextResponse.next();
  }

  if (isAuthorized(request.headers.get("authorization"), credentials)) {
    return NextResponse.next();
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
