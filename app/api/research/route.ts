import { getResearchProvider } from "@/lib/research/providers";
import type { ResearchApiError } from "@/lib/research/types";
import { validateResearchRequest } from "@/lib/research/validation";

/**
 * POST /api/research
 * Body: ResearchRequest → 200 CompetitorResearchResult | 4xx/5xx ResearchApiError
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Geçersiz istek gövdesi." } satisfies ResearchApiError, {
      status: 400,
    });
  }

  const { data, fieldErrors } = validateResearchRequest(body);
  if (!data) {
    return Response.json(
      { error: "Form bilgileri geçersiz.", fieldErrors } satisfies ResearchApiError,
      { status: 422 },
    );
  }

  // Demo-only switch so the error state can be shown in presentations.
  const url = new URL(request.url);
  if (process.env.NODE_ENV !== "production" && url.searchParams.get("simulateError") === "1") {
    await new Promise((resolve) => setTimeout(resolve, 800));
    return Response.json(
      { error: "Simüle edilmiş hata: araştırma servisine ulaşılamadı." } satisfies ResearchApiError,
      { status: 503 },
    );
  }

  try {
    const result = await getResearchProvider().runCompetitorResearch(data);
    return Response.json(result);
  } catch (err) {
    console.error("Research provider failed:", err);
    return Response.json(
      { error: "Araştırma sırasında beklenmeyen bir hata oluştu." } satisfies ResearchApiError,
      { status: 500 },
    );
  }
}
