import "server-only";

import { Type, type Schema } from "@google/genai";

import { MAX_CONDITIONS, MAX_ITEMS_PER_SECTION } from "./normalize";

/**
 * JSON schema of the feasibility step. The model cites findings only by id
 * (E1, E2…); the backend adds the sources.
 */
const item: Schema = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING },
    evidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["text", "evidenceIds"],
};

const list = (max: number): Schema => ({ type: Type.ARRAY, maxItems: String(max), items: item });

export const FEASIBILITY_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    market: list(MAX_ITEMS_PER_SECTION),
    competition: list(MAX_ITEMS_PER_SECTION),
    revenueModel: list(MAX_ITEMS_PER_SECTION),
    startupCosts: list(MAX_ITEMS_PER_SECTION),
    risks: list(MAX_ITEMS_PER_SECTION),
    conditions: list(MAX_CONDITIONS),
    verdict: { type: Type.STRING, enum: ["viable", "conditional", "weak"] },
    verdictReason: item,
  },
  required: [
    "market",
    "competition",
    "revenueModel",
    "startupCosts",
    "risks",
    "conditions",
    "verdict",
    "verdictReason",
  ],
  // The verdict comes last, so it is written after the sections it rests on.
  propertyOrdering: [
    "market",
    "competition",
    "revenueModel",
    "startupCosts",
    "risks",
    "conditions",
    "verdictReason",
    "verdict",
  ],
};
