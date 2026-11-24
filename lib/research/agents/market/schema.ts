import "server-only";

import { Type, type Schema } from "@google/genai";

const SOURCE_IDS: Schema = { type: Type.ARRAY, items: { type: Type.STRING } };

/** A claim plus the ids of the sources that support it. */
const FINDING: Schema = {
  type: Type.OBJECT,
  properties: { text: { type: Type.STRING }, sourceIds: SOURCE_IDS },
  required: ["text", "sourceIds"],
};

/**
 * JSON schema for the market agent's step 2 (structuring). Like the competitor
 * schema, the model never writes URLs: it only references sources by id.
 */
export const MARKET_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    segments: {
      type: Type.ARRAY,
      maxItems: "4",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          sourceIds: SOURCE_IDS,
        },
        required: ["name", "description", "sourceIds"],
      },
    },
    needs: { type: Type.ARRAY, maxItems: "5", items: FINDING },
    trends: { type: Type.ARRAY, maxItems: "5", items: FINDING },
    opportunities: { type: Type.ARRAY, maxItems: "5", items: FINDING },
    barriers: { type: Type.ARRAY, maxItems: "5", items: FINDING },
    risks: { type: Type.ARRAY, maxItems: "4", items: FINDING },
    marketSize: {
      type: Type.ARRAY,
      maxItems: "3",
      items: {
        type: Type.OBJECT,
        properties: {
          value: { type: Type.STRING },
          scope: { type: Type.STRING },
          period: { type: Type.STRING },
          growth: { type: Type.STRING, nullable: true },
          sourceIds: SOURCE_IDS,
        },
        required: ["value", "scope", "period", "growth", "sourceIds"],
      },
    },
    missingData: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: [
    "summary",
    "segments",
    "needs",
    "trends",
    "opportunities",
    "barriers",
    "marketSize",
    "missingData",
  ],
};
