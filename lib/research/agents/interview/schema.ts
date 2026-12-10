import "server-only";

import { Type, type Schema } from "@google/genai";

import { MAX_QUESTIONS } from "./normalize";

/**
 * JSON schema of the interview step. The model cites findings only by id
 * (E1, E2…); the backend adds the finding text and its sources.
 */
export const INTERVIEW_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    questions: {
      type: Type.ARRAY,
      maxItems: String(MAX_QUESTIONS),
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          evidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["question", "evidenceIds"],
      },
    },
  },
  required: ["questions"],
};
