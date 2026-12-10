"use client";

import { useEffect, useSyncExternalStore } from "react";

import { useLang } from "@/components/i18n/Language";
import { fetchMe, login, logout } from "@/lib/auth/client";
import type { Language } from "@/lib/i18n";
import type { AuthMeResponse, AuthUser, ResearchQuota } from "@/lib/research/types";
import { ROUTES } from "@/lib/site";

/**
 * Sign-in state shared by the header, sidebar, form and history list. One
 * `GET /api/auth/me` serves the whole page. The session itself lives in
 * cookies set by the server; nothing is kept in browser storage.
 */
export type AuthState =
  /** Not known yet. */
  | { status: "loading" }
  /** `/api/auth/me` could not be reached; asked again on the next page view. */
  | { status: "unknown" }
  /** No account system on this server (local development): sign-in UI is hidden. */
  | { status: "off" }
  | { status: "signed-out" }
  | {
      status: "signed-in";
      user: AuthUser;
      /** Developer account: unlimited research, always saved to the account. */
      developer?: boolean;
      /** Research credits; null/undefined when not known yet. */
      quota?: ResearchQuota | null;
    };

const LOADING: AuthState = { status: "loading" };

let state: AuthState = LOADING;
let pendingLoad: Promise<void> | null = null;
/** Last account seen in this tab, to notice a different person signing in. */
let lastUserId: string | null = null;
const listeners = new Set<() => void>();

function setState(next: AuthState) {
  state = next;
  if (next.status === "signed-in") lastUserId = next.user.id;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function signedIn(me: AuthMeResponse, user: AuthUser): AuthState {
  return { status: "signed-in", user, developer: me.developer === true, quota: me.quota ?? null };
}

function load(lang: Language) {
  if (pendingLoad || (state.status !== "loading" && state.status !== "unknown")) return;
  pendingLoad = fetchMe(lang)
    .then((me) => {
      // A sign-in that finished meanwhile is newer than this answer.
      if (state.status === "signed-in") return;
      if (!me.authEnabled) setState({ status: "off" });
      else setState(me.user ? signedIn(me, me.user) : { status: "signed-out" });
    })
    .catch(() => {
      if (state.status === "loading") setState({ status: "unknown" });
    })
    .finally(() => {
      pendingLoad = null;
    });
}

export function useAuth(): AuthState {
  const { lang } = useLang();
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
  useEffect(() => load(lang), [lang]);
  return current;
}

/** The server answered AUTH_REQUIRED: there is no (valid) session. */
export function markSignedOut() {
  if (state.status !== "signed-out") setState({ status: "signed-out" });
}

/** Signs in. Throws ResearchRequestError. Returns true when this is another account than before. */
export async function signIn(email: string, password: string, lang: Language): Promise<boolean> {
  const user = await login(email, password, lang);
  const switched = lastUserId !== null && lastUserId !== user.id;
  setState({ status: "signed-in", user });
  // Developer flag and credits come from /api/auth/me.
  fetchMe(lang)
    .then((me) => {
      if (state.status === "signed-in" && me.user?.id === state.user.id) setState(signedIn(me, me.user));
    })
    .catch(() => {});
  return switched;
}

/** A research answer carries the credits left: keep the shown number current. */
export function updateQuota(quota: ResearchQuota | undefined) {
  if (!quota || state.status !== "signed-in") return;
  setState({ ...state, quota });
}

/**
 * Signs out, then loads the landing page from scratch: Next.js keeps visited
 * pages in memory, and the previous user's results must not stay there.
 */
export async function signOut(lang: Language): Promise<void> {
  await logout(lang);
  window.location.assign(ROUTES.home);
}
