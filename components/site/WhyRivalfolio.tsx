import Link from "next/link";
import type { ReactNode } from "react";

import { L } from "@/components/i18n/Language";
import { ROUTES } from "@/lib/site";

const COMPARE: { chat: ReactNode; us: ReactNode }[] = [
  {
    chat: <L tr="Ne soracağını bilmen gerekir" en="You need to know what to ask" />,
    us: <L tr="Fikrini yazman yeterli; gerisi hazır" en="Just write your idea; the rest is ready" />,
  },
  {
    chat: <L tr="Kaynaksız cevap ya da çalışmayan link verebilir" en="May answer without sources or give broken links" />,
    us: <L tr="Linkler yalnızca gerçek web aramasından gelir" en="Links come only from a real web search" />,
  },
  {
    chat: <L tr="Bilmediğini tahminle doldurabilir" en="May fill gaps with guesses" />,
    us: <L tr="Bulunamayan bilgi tahmin edilmez, ayrıca listelenir" en="Missing information is listed, never guessed" />,
  },
  {
    chat: <L tr="Her seferinde farklı biçimde uzun bir metin" en="A long text, shaped differently every time" />,
    us: (
      <L
        tr="Her seferinde aynı rapor: rakipler, pazar, hibeler, SWOT, PDF"
        en="The same report every time: competitors, market, grants, SWOT, PDF"
      />
    ),
  },
  {
    chat: <L tr="Cevap biter, sıradaki adım sende" en="The answer ends; the next step is on you" />,
    us: <L tr="“Sırada ne var?” ile ilk adımların hazır" en="“What next?” gives you your first steps" />,
  },
];

const PLANS = [
  {
    name: "Quick",
    tag: <L tr="Hızlı ilk bakış" en="A fast first look" />,
    time: <L tr="~15–40 sn" en="~15–40 s" />,
    credits: 1,
    items: [
      <L key="1" tr="5'e kadar rakip, fiyatları ve kaynakları" en="Up to 5 competitors, their prices and sources" />,
      <L key="2" tr="Kısa pazar özeti" en="A short market summary" />,
      <L key="3" tr="Başvurabileceğin hibeler" en="Grants you could apply for" />,
      <L key="4" tr="SWOT ve risk matrisi" en="SWOT and risk matrix" />,
      <L key="5" tr="PDF rapor" en="PDF report" />,
    ],
    featured: false,
  },
  {
    name: "Deep",
    tag: <L tr="Kararını sağlama al" en="Back up your decision" />,
    time: <L tr="Biraz daha uzun" en="A little longer" />,
    credits: 3,
    items: [
      <L key="1" tr="Quick'teki her şey" en="Everything in Quick" />,
      <L key="4" tr="8'e kadar rakip" en="Up to 8 competitors" />,
      <L key="2" tr="Her bulgunun kaynakta yazan cümlesi" en="The exact sentence behind each finding" />,
      <L key="3" tr="Müşterilerine sorabileceğin görüşme soruları" en="Interview questions for your customers" />,
    ],
    featured: true,
  },
];

/**
 * Draft credit packs for the beta (payments are not open yet). TL and USD are
 * set separately for each market, not converted from each other.
 */
const PACKS = [
  { credits: 3, tr: "Deneme", en: "Starter", tl: "69 TL", usd: "$3.99", featured: false },
  { credits: 10, tr: "Girişimci", en: "Founder", tl: "199 TL", usd: "$8.99", featured: true },
  { credits: 30, tr: "Ekip", en: "Team", tl: "499 TL", usd: "$19.99", featured: false },
];

/** Landing sections: how it differs from a chatbot, and Quick vs Deep. */
export function WhyRivalfolio() {
  return (
    <>
      <section id="neden" aria-labelledby="why-heading" className="scroll-mt-16 border-t border-line-strong/30 bg-surface/40 xl:scroll-mt-6">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <p className="font-mono text-xs tracking-wider text-brand">
            <L tr="NEDEN RIVALFOLIO?" en="WHY RIVALFOLIO?" />
          </p>
          <h2 id="why-heading" className="mt-2 max-w-2xl font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            <L tr="Bir sohbet botuna sormaktan farkı ne?" en="How is it different from asking a chatbot?" />
          </h2>
          <div className="mt-8 overflow-hidden rounded-card border-[1.5px] border-line-strong bg-surface shadow-hard">
            <div className="grid grid-cols-2 border-b-[1.5px] border-line-strong text-sm font-bold">
              <p className="px-4 py-3 text-ink-soft sm:px-6">
                <L tr="Sohbet botuna sormak" en="Asking a chatbot" />
              </p>
              <p className="border-l-[1.5px] border-line-strong bg-brand px-4 py-3 text-brand-ink sm:px-6">Rivalfolio</p>
            </div>
            <ul>
              {COMPARE.map((row, index) => (
                <li key={index} className="grid grid-cols-2 border-b border-line text-sm leading-6 last:border-b-0">
                  <p className="flex gap-2 px-4 py-3 text-ink-soft sm:px-6">
                    <span aria-hidden className="text-ink-faint">✕</span>
                    {row.chat}
                  </p>
                  <p className="flex gap-2 border-l-[1.5px] border-line-strong px-4 py-3 font-medium text-ink sm:px-6">
                    <span aria-hidden className="text-brand">✓</span>
                    {row.us}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="planlar" aria-labelledby="plans-heading" className="scroll-mt-16 border-t border-line-strong/30 xl:scroll-mt-6">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
          <p className="font-mono text-xs tracking-wider text-brand">QUICK · DEEP</p>
          <h2 id="plans-heading" className="mt-2 font-display text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            <L tr="Hızlı bak ya da derine in." en="Take a quick look or go deep." />
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {PLANS.map((plan) => (
              <div
                key={plan.name}
                className={`relative flex flex-col rounded-card border-[1.5px] border-line-strong p-6 ${
                  plan.featured ? "bg-ink text-surface shadow-hard-lg" : "bg-surface text-ink shadow-hard"
                }`}
              >
                {plan.featured && (
                  <span className="absolute -top-3 right-5 rounded-full border-[1.5px] border-line-strong bg-mark px-3 py-0.5 text-xs font-bold text-ink">
                    <L tr="En kapsamlı" en="Most complete" />
                  </span>
                )}
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-display text-3xl font-black">{plan.name}</h3>
                  <span className={`font-mono text-xs ${plan.featured ? "text-surface/70" : "text-ink-faint"}`}>{plan.time}</span>
                </div>
                <p className={`mt-1 text-sm font-semibold ${plan.featured ? "text-mark" : "text-brand"}`}>{plan.tag}</p>
                <p className="mt-4 font-display text-4xl font-black">
                  {plan.credits} <span className="text-base font-semibold"><L tr="kredi" en={plan.credits === 1 ? "credit" : "credits"} /></span>
                </p>
                <ul className="mt-5 flex-1 space-y-2.5 text-sm leading-6">
                  {plan.items.map((item, index) => (
                    <li key={index} className="flex gap-2.5">
                      <span aria-hidden className={plan.featured ? "text-mark" : "text-brand"}>✓</span>
                      {item}
                    </li>
                  ))}
                </ul>
                <Link
                  href={`${ROUTES.workspace}#arastir`}
                  className={`mt-6 inline-block self-start rounded-ctl border-[1.5px] border-line-strong px-5 py-2.5 text-sm font-bold shadow-hard-sm transition-transform hover:-translate-y-0.5 ${
                    plan.featured ? "bg-mark text-ink" : "bg-brand text-brand-ink"
                  }`}
                >
                  <L tr={`${plan.name} ile başla`} en={`Start with ${plan.name}`} /> →
                </Link>
              </div>
            ))}
          </div>
          {/* Credit packs */}
          <h3 className="mt-12 font-display text-2xl font-bold tracking-tight text-ink">
            <L tr="Kredi paketleri" en="Credit packs" />
          </h3>
          <p className="mt-1 text-sm text-ink-soft">
            <L
              tr="Abonelik yok: krediyi al, istediğin zaman kullan. Quick 1, Deep 3 kredi."
              en="No subscription: buy credits, use them whenever you like. Quick costs 1, Deep 3 credits."
            />
          </p>
          <ul className="mt-6 grid gap-4 sm:grid-cols-3 sm:gap-3">
            {PACKS.map((pack) => (
              <li
                key={pack.credits}
                className={`relative flex items-baseline justify-between gap-3 rounded-card border-[1.5px] px-4 py-3 sm:block sm:p-5 ${
                  pack.featured ? "border-brand bg-brand-soft" : "border-line-strong bg-surface"
                }`}
              >
                {pack.featured && (
                  <span className="absolute -top-3 left-5 rounded-full bg-brand px-2.5 py-0.5 text-xs font-bold text-brand-ink">
                    <L tr="En çok tercih edilen" en="Most popular" />
                  </span>
                )}
                <p className="text-sm font-semibold text-ink-soft">
                  <L tr={pack.tr} en={pack.en} /> · {pack.credits} <L tr="kredi" en="credits" />
                </p>
                <p className="text-right sm:mt-1 sm:text-left">
                  <span className="block font-display text-2xl font-black text-ink sm:text-3xl">
                    <L tr={pack.tl} en={pack.usd} />
                  </span>
                  <span className="block text-xs text-ink-faint">
                    <L tr={pack.usd} en={pack.tl} />
                  </span>
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-4 rounded-ctl border border-dashed border-line-strong px-4 py-3 text-sm text-ink-soft">
            <strong className="text-ink">Beta.</strong>{" "}
            <L
              tr="Fiyatlar taslaktır ve ödeme henüz açık değil. Erken erişim için kayıt ol; hesabını onaylayınca araştırmaya başlarsın."
              en="Prices are a draft and payments are not open yet. Sign up for early access; you can start once we approve your account."
            />{" "}
            <Link href={`${ROUTES.login}?kayit=1`} className="font-semibold text-brand underline underline-offset-4">
              <L tr="Kayıt ol →" en="Sign up →" />
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
