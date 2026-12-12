import "server-only";

import { Type, type Schema } from "@google/genai";

/**
 * JSON schema for step 2 (structuring). The model never writes URLs here; it
 * only references sources by id ("S1", "S2", ...). Uses the Gemini SDK's
 * Schema format; another provider would need its own schema file.
 */
export const COMPETITOR_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    competitors: {
      type: Type.ARRAY,
      maxItems: "8",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          description: { type: Type.STRING },
          mainFeatures: { type: Type.ARRAY, items: { type: Type.STRING } },
          pricing: {
            type: Type.OBJECT,
            nullable: true,
            properties: {
              model: {
                type: Type.STRING,
                enum: ["free", "freemium", "subscription", "one-time", "enterprise", "unknown"],
              },
              details: { type: Type.STRING },
            },
            required: ["model", "details"],
          },
          sourceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["name", "description", "mainFeatures", "pricing", "sourceIds"],
      },
    },
    gaps: {
      type: Type.ARRAY,
      maxItems: "4",
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          sourceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["text", "sourceIds"],
      },
    },
    missingData: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["summary", "competitors", "missingData"],
};
