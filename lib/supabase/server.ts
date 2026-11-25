import "server-only";

import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

import type { AuthUser } from "../research/types";
import { getSupabaseConfig, hardenCookieOptions } from "./config";

/**
 * Supabase client bound to the visitor's session cookies (Route Handlers).
 * Every query runs as that user, so Row Level Security applies.
 * Returns null when Supabase is not configured.
 */
export async function createSupabaseServerClient(): Promise<SupabaseClient | null> {
  const config = getSupabaseConfig();
  if (!config) return null;
  const cookieStore = await cookies();

  return createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, hardenCookieOptions(options));
          }
        } catch {
          // Read-only contexts cannot set cookies; proxy.ts refreshes the session.
        }
      },
    },
  });
}

/**
 * The signed-in user, verified with Supabase Auth (getUser checks the token on
 * the server; never trust the cookie alone). Null when signed out or when
 * accounts are off.
 */
export async function getSessionUser(
  supabase?: SupabaseClient | null,
): Promise<AuthUser | null> {
  const client = supabase ?? (await createSupabaseServerClient());
  if (!client) return null;
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id, email: data.user.email ?? "" };
}
