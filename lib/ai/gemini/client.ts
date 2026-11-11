import "server-only";

import { GoogleGenAI, ThinkingLevel, type ThinkingConfig } from "@google/genai";

import { ResearchError } from "../../research/server/errors";

/**
 * Default model (checked against ai.google.dev pricing, Nov 2026):
 *  - `gemini-2.5-flash` (suggested in the task document) is deprecated.
 *  - Gemini 3.x Flash models have NO Google Search grounding on the free tier.
 *  - `gemini-2.5-flash-lite` is not deprecated and its free tier includes
 *    grounding (up to 500 requests/day), so it fits a free Week 1 prototype.
 * With billing enabled, a newer model (e.g. gemini-3.6-flash) can be set via GEMINI_MODEL.
 */
export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash-lite";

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
