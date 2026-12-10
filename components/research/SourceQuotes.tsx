"use client";

import { useLang } from "@/components/i18n/Language";
import type { SourceLink } from "@/lib/research/types";

import { SourceRef } from "./CompetitorCard";

/**
 * Deep Analysis: "Where did this come from?" — the passage each source says,
 * copied word for word by the backend (never translated). Renders nothing
 * when no source of the finding has a quote (Quick, or no match).
 */
export function SourceQuotes({
  sources,
  refNumbers,
  className = "mt-2",
}: {
  sources: SourceLink[];
  refNumbers: ReadonlyMap<string, number>;
  className?: string;
}) {
  const { t } = useLang();
  const quoted = sources.filter((s) => s.quote);
  if (quoted.length === 0) return null;
  return (
    <div className={`${className} space-y-1.5`}>
      {quoted.map((source) => {
        const number = refNumbers.get(source.url);
        return (
          <blockquote
            key={source.url}
            cite={source.url}
            className="border-l-2 border-brand pl-3 text-xs italic leading-5 text-ink-soft"
          >
            <span className="sr-only">{t("Kaynakta yazan: ", "The source says: ")}</span>
            “{source.quote}”
            {number !== undefined && (
              <span className="ml-1.5 not-italic">
                <SourceRef number={number} />
              </span>
            )}
          </blockquote>
        );
      })}
    </div>
  );
}
