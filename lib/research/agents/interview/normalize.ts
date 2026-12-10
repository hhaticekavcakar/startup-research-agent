import "server-only";

import { ResearchError } from "../../server/errors";
import type { InterviewQuestion, SourceLink } from "../../types";
import type { Evidence } from "../analysis/evidence";
import { numbersIn } from "../analysis/normalize";
import { cleanText, isRecord } from "../shared";

export const MAX_QUESTIONS = 8;
export const MIN_QUESTIONS = 3;
const MAX_QUESTION_CHARS = 200;
const MAX_SOURCES = 4;

/**
 * Questions about the future, about liking the idea or asking for a promise.
 * Customers answer these politely and wrongly, so they are dropped even if the
 * prompt forbids them ("Would you use…?", "Kullanır mısın?").
 */
// JavaScript's \b only knows ASCII letters, so it never matches before "ö" or
// "ı". Word edges here are "no letter before / after" in any alphabet.
const word = (body: string) => new RegExp(`(?<!\\p{L})(?:${body})(?!\\p{L})`, "iu");

const LEADING = [
  word("would you"),
  word("will you"),
  word("would it"),
  word("do you (?:like|want|think)"),
  word("if (?:there|we|you) (?:were|was|had|could|offered)"),
  word("interested in"),
  word("pay for"),
  word("would .* pay"),
  word("kullan(?:ır|mak ister|maz) m[ıi]\\p{L}*"),
  word("ister mi(?:siniz|sin)?"),
  word("öde(?:r|meye razı|mek ister)"),
  word("razı ol\\p{L}*"),
  word("satın al(?:ır|mak ister)"),
  word("beğen(?:ir|di)\\p{L}*"),
  word("ilgilen(?:ir|ir miydiniz)"),
  word("düşünür m[üu]\\p{L}*"),
  word("olsaydı|olsa|olursa"),
  word("tercih eder\\p{L}*"),
];

export function isLeading(question: string): boolean {
  return LEADING.some((re) => re.test(question));
}

function mergeSources(cited: Evidence[]): SourceLink[] {
  const seen = new Set<string>();
  const out: SourceLink[] = [];
  for (const e of cited) {
    for (const s of e.sources) {
      if (seen.has(s.url) || out.length >= MAX_SOURCES) continue;
      seen.add(s.url);
      out.push({ title: s.title, url: s.url });
    }
  }
  return out;
}

/**
 * Turns the model's untrusted JSON into interview questions. A question is
 * dropped when it cites no known finding, is leading or hypothetical, repeats
 * another one, or has a number that is not in the finding it cites. Throws
 * INVALID_AI_RESPONSE when fewer than MIN_QUESTIONS are left.
 */
export function normalizeInterview(input: { raw: unknown; evidence: Evidence[] }): InterviewQuestion[] {
  if (!isRecord(input.raw) || !Array.isArray(input.raw.questions)) {
    throw new ResearchError("INVALID_AI_RESPONSE", { logNote: "interview: no questions array" });
  }
  const byId = new Map(input.evidence.map((e) => [e.id, e]));
  const seen = new Set<string>();
  const out: InterviewQuestion[] = [];

  for (const item of input.raw.questions) {
    if (out.length >= MAX_QUESTIONS || !isRecord(item)) continue;
    let question = cleanText(item.question, MAX_QUESTION_CHARS);
    if (question.length < 10) continue;
    if (!/[?？]$/.test(question)) question = `${question.replace(/[.!…\s]+$/, "")}?`;
    if (isLeading(question)) continue;

    const ids = Array.isArray(item.evidenceIds) ? item.evidenceIds : [];
    const cited = ids
      .map((id) => (typeof id === "string" ? byId.get(id.trim().toUpperCase()) : undefined))
      .filter((e): e is Evidence => e !== undefined);
    if (cited.length === 0) continue;

    // A number must come from the finding the question rests on.
    const known = new Set(cited.flatMap((e) => numbersIn(e.text)));
    if (numbersIn(question).some((n) => !known.has(n))) continue;

    const key = question.toLocaleLowerCase("tr-TR").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    if (seen.has(key)) continue;
    seen.add(key);

    out.push({ question, basedOn: cited[0].display, sources: mergeSources(cited) });
  }

  if (out.length < MIN_QUESTIONS) {
    throw new ResearchError("INVALID_AI_RESPONSE", {
      logNote: `interview: only ${out.length} usable questions`,
    });
  }
  return out;
}
