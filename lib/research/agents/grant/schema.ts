import "server-only";

import { Type, type Schema } from "@google/genai";

/**
 * JSON schema for the grant agent's step 2 (structuring). Like the other
 * agents, the model never writes URLs: it only references sources by id.
 */
export const GRANT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    programs: {
      type: Type.ARRAY,
      maxItems: "5",
      items: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          provider: { type: Type.STRING },
          kind: { type: Type.STRING },
          amount: { type: Type.STRING, nullable: true },
          deadline: { type: Type.STRING, nullable: true },
          eligibility: { type: Type.STRING },
          fit: { type: Type.STRING },
          sourceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["name", "provider", "kind", "amount", "deadline", "eligibility", "fit", "sourceIds"],
      },
    },
    missingData: { type: Type.ARRAY, items: { type: Type.STRING } },
  },
  required: ["summary", "programs", "missingData"],
};
