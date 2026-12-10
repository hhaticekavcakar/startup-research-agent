import "server-only";

import { Type, type Schema } from "@google/genai";

const IDS = { type: Type.ARRAY, items: { type: Type.STRING } } as const;
const FINDING: Schema = {
  type: Type.OBJECT,
  properties: { text: { type: Type.STRING }, sourceIds: IDS },
  required: ["text", "sourceIds"],
};

/** JSON schema of the local business structuring step. The model never writes URLs. */
export const LOCAL_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    rivals: {
      type: Type.ARRAY,
      maxItems: "8",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          place: { type: Type.STRING },
          knownFor: { type: Type.ARRAY, items: { type: Type.STRING } },
          price: { type: Type.STRING, nullable: true },
          sourceIds: IDS,
        },
        required: ["name", "place", "knownFor", "price", "sourceIds"],
      },
    },
    steps: {
      type: Type.ARRAY,
      maxItems: "5",
      items: {
        type: Type.OBJECT,
        properties: { title: { type: Type.STRING }, text: { type: Type.STRING }, sourceIds: IDS },
        required: ["title", "text", "sourceIds"],
      },
    },
    supports: {
      type: Type.ARRAY,
      maxItems: "4",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          provider: { type: Type.STRING },
          kind: { type: Type.STRING },
          amount: { type: Type.STRING, nullable: true },
          deadline: { type: Type.STRING, nullable: true },
          who: { type: Type.STRING },
          fit: { type: Type.STRING },
          sourceIds: IDS,
        },
        required: ["name", "provider", "kind", "amount", "deadline", "who", "fit", "sourceIds"],
      },
    },
    market: { type: Type.ARRAY, maxItems: "4", items: FINDING },
    risks: { type: Type.ARRAY, maxItems: "4", items: FINDING },
    missingData: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["summary", "rivals", "steps", "supports", "market", "risks", "missingData"],
};
