/**
 * A story-sized (1080 × 1920) image of a report's highlights, drawn in the
 * browser and shared (phones) or downloaded (desktop). Nothing is uploaded.
 */
import type { Language } from "../i18n";
import { getMarketLabel } from "./options";
import type { CompetitorResearchResult } from "./types";

const W = 1080;
const H = 1920;
const C = { night: "#14143c", cream: "#f7f1e8", pink: "#ff6b9a", yellow: "#ffd166", lav: "#c9b8ff", faint: "#9a94c4" };

function fontFamily(variable: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return value ? `${value}, ${fallback}` : fallback;
}

export async function drawShareCard(result: CompetitorResearchResult, lang: Language): Promise<Blob> {
  const t = (tr: string, en: string) => (lang === "en" ? en : tr);
  const serif = fontFamily("--font-fraunces", "Georgia, serif");
  const sans = fontFamily("--font-instrument", "system-ui, sans-serif");
  const mono = fontFamily("--font-dm-mono", "monospace");
  await document.fonts?.ready;

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;

  // Background
  g.fillStyle = C.night;
  g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.9, 120, 0, W * 0.9, 120, 900);
  glow.addColorStop(0, "rgba(120,70,200,0.55)");
  glow.addColorStop(1, "rgba(20,20,60,0)");
  g.fillStyle = glow;
  g.fillRect(0, 0, W, H);

  const x = 96;
  const maxW = W - x * 2;
  let y = 190;

  g.fillStyle = C.cream;
  g.font = `700 54px ${sans}`;
  g.fillText("Rivalfolio", x, y);
  if (result.dataOrigin === "mock") {
    g.font = `500 30px ${mono}`;
    g.fillStyle = C.yellow;
    g.fillText(t("ÖRNEK RAPOR", "SAMPLE REPORT"), W - x - g.measureText(t("ÖRNEK RAPOR", "SAMPLE REPORT")).width, y);
  }

  // Headline. The idea itself is never written on the image, so it cannot be copied.
  y += 190;
  g.fillStyle = C.cream;
  g.font = `900 104px ${serif}`;
  g.fillText(t("Fikrimi", "I researched"), x, y);
  y += 116;
  g.fillStyle = C.pink;
  g.font = `italic 900 104px ${serif}`;
  g.fillText(t("araştırdım.", "my idea."), x, y);

  // "Hidden idea" box: redacted lines instead of the text.
  y += 80;
  const box = (bx: number, by: number, bw: number, bh: number, r: number) => {
    g.beginPath();
    g.roundRect(bx, by, bw, bh, r);
  };
  box(x, y, maxW, 230, 28);
  g.fillStyle = "rgba(255,255,255,0.06)";
  g.fill();
  g.strokeStyle = "rgba(201,184,255,0.45)";
  g.lineWidth = 3;
  g.stroke();
  g.fillStyle = C.lav;
  g.font = `500 30px ${mono}`;
  g.fillText(t("🔒 FİKİR GİZLİ", "🔒 IDEA KEPT PRIVATE"), x + 40, y + 62);
  g.fillStyle = "rgba(247,241,232,0.22)";
  [0.92, 0.78, 0.55].forEach((share, i) => {
    box(x + 40, y + 98 + i * 40, (maxW - 80) * share, 22, 11);
    g.fill();
  });
  y += 230 + 56;

  // Market and report type as chips.
  const market = getMarketLabel(result.request.targetMarket, lang);
  const kind = result.request.analysisType === "deep" ? "Deep" : "Quick";
  g.font = `600 34px ${sans}`;
  let cx = x;
  for (const label of [market, kind]) {
    const w = g.measureText(label).width + 56;
    box(cx, y, w, 64, 32);
    g.fillStyle = label === kind ? C.yellow : "rgba(255,255,255,0.1)";
    g.fill();
    g.fillStyle = label === kind ? C.night : C.cream;
    g.fillText(label, cx + 28, y + 44);
    cx += w + 16;
  }
  y += 64 + 70;

  // Stats: 2 × 2 cards.
  const stats: [number, string][] = [
    [result.competitors.length, t("rakip bulundu", "competitors found")],
    [result.grant?.programs.length ?? 0, t("destek programı", "support programs")],
    [result.analysis?.opportunities.length ?? 0, t("fırsat", "opportunities")],
    [result.analysis?.threats.length ?? 0, t("risk", "risks")],
  ];
  const gap = 24;
  const cw = (maxW - gap) / 2;
  const ch = 230;
  stats.forEach(([value, label], i) => {
    const bx = x + (i % 2) * (cw + gap);
    const by = y + Math.floor(i / 2) * (ch + gap);
    box(bx, by, cw, ch, 28);
    g.fillStyle = i === 0 ? C.pink : "rgba(255,255,255,0.07)";
    g.fill();
    g.fillStyle = i === 0 ? C.night : C.pink;
    g.font = `900 120px ${serif}`;
    g.fillText(String(value), bx + 36, by + 130);
    g.fillStyle = i === 0 ? C.night : C.cream;
    g.font = `600 34px ${sans}`;
    g.fillText(label, bx + 36, by + 186);
  });

  // One line in the empty space above the footer.
  g.fillStyle = C.cream;
  g.font = `italic 700 50px ${serif}`;
  g.fillText(t("Rakiplerim belli. Sıra ilk adımda.", "I know my rivals. Next: step one."), x, y + 2 * ch + gap + 130);

  // Footer
  g.fillStyle = C.yellow;
  g.fillRect(x, H - 250, 220, 12);
  g.fillStyle = C.cream;
  g.font = `700 46px ${sans}`;
  g.fillText(t("Sen de fikrini araştır:", "Research your idea too:"), x, H - 170);
  g.fillStyle = C.yellow;
  g.font = `500 46px ${mono}`;
  g.fillText("rivalfolio.com", x, H - 105);

  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("canvas"))), "image/png"),
  );
}

/** Shares the image on phones that support it; downloads it everywhere else. */
export async function shareReportCard(result: CompetitorResearchResult, lang: Language): Promise<void> {
  const blob = await drawShareCard(result, lang);
  const file = new File([blob], "rivalfolio.png", { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "Rivalfolio" });
      return;
    } catch (error) {
      if ((error as Error).name === "AbortError") return;
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "rivalfolio.png";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
