/**
 * Labels of the patent pre-search (Deep Analysis), shared by the PDF and the
 * report page. Client-safe: no server imports.
 */
import type { PatentStatus } from "./types";

type Text = { tr: string; en: string };

export const PATENT_STATUS: Record<PatentStatus, Text> = {
  granted: { tr: "Verilmiş patent", en: "Granted patent" },
  application: { tr: "Başvuru", en: "Application" },
  ended: { tr: "Artık geçerli değil", en: "No longer in force" },
  unknown: { tr: "Durumu bulunamadı", en: "Status not found" },
};

/** Must be shown next to the results. */
export const PATENT_NOTE: Text = {
  tr: "Bu bir ön araştırmadır, hukuki görüş değildir. Tek bir web aramasına dayanır ve tüm patentleri kapsamaz. Bir patentin bugün geçerli olup olmadığını patent sayfasından kontrol et; karar vermeden önce bir patent vekiline danış.",
  en: "This is a pre-search, not legal advice. It rests on one web search and does not cover every patent. Check on the patent page whether a patent is still in force, and ask a patent attorney before you decide.",
};

/** Shown when at least one patent has the status "ended": what that means for the idea. */
export const PATENT_ENDED: { title: Text; text: Text } = {
  title: { tr: "“Artık geçerli değil” ne anlama geliyor?", en: "What does “No longer in force” mean?" },
  text: {
    tr: "Bu patentin süresi dolmuş ya da başvurusu bırakılmış; bu yüzden raporda tehdit sayılmaz. Ama benzer bir fikrin daha önce düşünüldüğünü gösterir: fikrin tamamen yeni olmayabilir. Farkını fikrin kendisiyle değil, onu nasıl uyguladığınla göstermeye çalış.",
    en: "The patent has ended or its application was dropped, so the report does not count it as a threat. But it shows that someone had a similar idea before: yours may not be entirely new. Try to stand out by how you carry the idea out, not by the idea itself.",
  },
};

/** Shown when nothing was found: an empty list never means "no patents exist". */
export const PATENT_EMPTY: Text = {
  tr: "Bu aramada fikre benzeyen kaynaklı bir patent bulunamadı. Bu, benzer patent olmadığı anlamına gelmez.",
  en: "This search found no sourced patent similar to the idea. That does not mean no similar patent exists.",
};
