"use client";

import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * False in server HTML and until React has attached the event handlers. Forms
 * keep their submit button off until then, so the browser never submits them
 * natively (which could put the form content into the URL).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
