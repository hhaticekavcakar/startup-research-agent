import "server-only";

import { Type, type Schema } from "@google/genai";

/** Step 2 of the revenue lookup. Sources are referenced by id only, never by URL. */
export const REVENUE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    revenues: {
      type: Type.ARRAY,
      maxItems: "10",
      items: {
        type: Type.OBJECT,
        properties: {
          companyId: { type: Type.STRING },
          found: { type: Type.BOOLEAN },
          value: { type: Type.STRING, nullable: true },
          year: { type: Type.STRING, nullable: true },
          kind: { type: Type.STRING },
          sourceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ["companyId", "found", "value", "year", "kind", "sourceIds"],
      },
    },
  },
  required: ["revenues"],
};
