/**
 * Counts one product event (our single metric: PDF, application text, Deep).
 * Sent to Microsoft Clarity as a custom event, so it shows up as a filter in
 * the Clarity dashboard. Does nothing unless Clarity was loaded, which happens
 * only after the visitor's consent (components/site/AnalyticsConsent.tsx).
 * Never pass idea text or other personal data here.
 */
export type TrackEvent =
  | "research_start_quick"
  | "research_start_deep"
  | "pdf_download"
  | "application_open"
  | "application_copy_section"
  | "application_copy_all"
  | "deep_upsell_click";

export function track(event: TrackEvent | string) {
  if (typeof window === "undefined") return;
  const clarity = (window as unknown as { clarity?: (...args: unknown[]) => void }).clarity;
  try {
    clarity?.("event", event);
  } catch {
    /* analytics must never break the app */
  }
}
