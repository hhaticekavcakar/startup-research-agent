import "server-only";

import { Type, type Schema } from "@google/genai";

import { MAX_ACTIONS, MAX_ITEMS_PER_QUADRANT } from "./normalize";

/**
 * JSON schema of the SWOT step. Like the agents, the model never writes URLs:
 * it only cites evidence by id (E1, E2…), and the backend adds the sources.
 */
const LEVEL: Schema = { type: Type.STRING, enum: ["low", "medium", "high"] };

const swotItem: Schema = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING },
    evidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["text", "evidenceIds"],
};

const matrixItem: Schema = {
  type: Type.OBJECT,
  properties: {
    text: { type: Type.STRING },
    evidenceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
    impact: LEVEL,
    likelihood: LEVEL,
    reason: { type: Type.STRING },
    actions: { type: Type.ARRAY, maxItems: String(MAX_ACTIONS), items: { type: Type.STRING } },
  },
  required: ["text", "evidenceIds", "impact", "likelihood", "reason", "actions"],
};

const list = (items: Schema): Schema => ({
  type: Type.ARRAY,
  maxItems: String(MAX_ITEMS_PER_QUADRANT),
  items,
});

export const ANALYSIS_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    strengths: list(swotItem),
    weaknesses: list(swotItem),
    opportunities: list(matrixItem),
    threats: list(matrixItem),
  },
  required: ["summary", "strengths", "weaknesses", "opportunities", "threats"],
};
