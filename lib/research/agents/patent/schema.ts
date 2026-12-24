import "server-only";

import { Type, type Schema } from "@google/genai";

/**
 * JSON schema for the patent agent's step 2 (structuring). Like the other
 * agents, the model never writes URLs: it only references sources by id.
 */
export const PATENT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    patents: {
      type: Type.ARRAY,
      maxItems: "5",
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          number: { type: Type.STRING },
          owner: { type: Type.STRING, nullable: true },
          date: { type: Type.STRING, nullable: true },
          ended: { type: Type.BOOLEAN },
          about: { type: Type.STRING },
          similarity: { type: Type.STRING },
          sourceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["title", "number", "owner", "date", "ended", "about", "similarity", "sourceIds"],
      },
    },
    missingData: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["summary", "patents", "missingData"],
};
