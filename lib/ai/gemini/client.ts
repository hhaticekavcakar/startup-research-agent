import "server-only";

import { GoogleGenAI, ThinkingLevel, type ThinkingConfig } from "@google/genai";

import { ResearchError } from "../../research/server/errors";

/**
 * Default model (checked against the live API and AI Studio limits, Nov 2026):
 *  - `gemini-2.5-flash` / `gemini-2.5-flash-lite` are closed to new users (404).
 *  - `gemini-3.6-flash` free tier: only 5 requests/min and 20 requests/day
 *    (= ~10 researches/day, since each research makes 2 calls).
 *  - `gemini-3.5-flash-lite` free tier: 15 requests/min, 500 requests/day.
 * Override with GEMINI_MODEL.
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * How step 1 searches the web (GEMINI_SEARCH):
 *  - "tavily" (default): Tavily search + Gemini without tools. Free tier OK.
 *  - "google": Gemini's built-in Google Search grounding. For new accounts
 *    this needs a paid tier (free-tier grounding quota is 0, HTTP 429).
 */
export type GeminiSearchMode = "tavily" | "google";

export function getGeminiSearchMode(): GeminiSearchMode {
  return process.env.GEMINI_SEARCH?.trim().toLowerCase() === "google" ? "google" : "tavily";
}

let client: GoogleGenAI | null = null;

/** Lazily creates the SDK client. The API key is read only on the server. */
export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ResearchError("CONFIG_MISSING_API_KEY", {
      logNote: "GEMINI_API_KEY is empty. Add it to .env.local and restart the server.",
    });
  }
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

/**
 * Keeps "thinking" small. Thinking tokens count against maxOutputTokens and
 * cost money, and our two steps don't need deep reasoning.
 *  - Gemini 3.x: thinkingLevel ("minimal" is not supported on 3.8 → "low").
 *  - Gemini 2.5 Flash / Flash-Lite: thinkingBudget 0 turns thinking off.
 *  - Other models: leave the provider default.
 */
export function thinkingConfigFor(
  model: string,
  level: "minimal" | "low",
): ThinkingConfig | undefined {
  if (model.startsWith("gemini-3")) {
    const minimalSupported = !model.startsWith("gemini-3.8");
    const useMinimal = level === "minimal" && minimalSupported;
    return { thinkingLevel: useMinimal ? ThinkingLevel.MINIMAL : ThinkingLevel.LOW };
  }
  if (model.startsWith("gemini-2.5-flash")) {
    return { thinkingBudget: 0 };
  }
  return undefined;
}
