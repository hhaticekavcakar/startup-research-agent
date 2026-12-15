import type { Metadata } from "next";
import type { ReactNode } from "react";

import { L } from "@/components/i18n/Language";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { INSTAGRAM_URL, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Gizlilik — ${SITE_NAME}`,
  description: "Rivalfolio hangi verileri neden işler, nerede saklar ve nasıl silebilirsin.",
};

function Part({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-6">
      <h2 className="font-display text-2xl font-bold tracking-tight text-ink">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-7 text-ink-soft">{children}</div>
    </section>
  );
}

/** Plain-language privacy notice (KVKK / GDPR style). */
export default function PrivacyPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="flex-1">
        <article className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
          <header>
            <p className="font-mono text-xs tracking-wider text-ink-faint">
              <L tr="GİZLİLİK" en="PRIVACY" />
            </p>
            <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
              <L tr="Verilerin ve sen" en="Your data and you" />
            </h1>
            <p className="mt-3 text-ink-soft">
              <L
                tr="Kısaca: fikrini yalnızca araştırmayı yapmak için kullanırız ve satmayız. Giriş yaptıysan araştırman hesabına kaydedilir; istemezsen kaydetmeyi kapatabilirsin."
                en="In short: we use your idea only to run the research and never sell it. If you are signed in, your research is saved to your account; you can turn saving off."
              />
            </p>
          </header>

          <Part title={<L tr="Hangi verileri işliyoruz?" en="What data do we process?" />}>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <L
                  tr="Araştırma için yazdığın fikir, seçtiğin pazar ve analiz türü."
                  en="The idea you write for a research, the market and the analysis type you choose."
                />
              </li>
              <li>
                <L
                  tr="Hesabın varsa e-posta adresin ve oturumunu açık tutan güvenli bir çerez. Erken erişime kayıt olurken yazdığın ad ve kullanım amacı, yalnızca hesabını onaylamak için kullanılır."
                  en="If you have an account: your email address and a secure cookie that keeps you signed in. The name and purpose you give when signing up for early access are used only to approve your account."
                />
              </li>
              <li>
                <L
                  tr="Tema ve dil tercihin ile (hesabın yoksa) son araştırmaların; bunlar yalnızca kendi tarayıcında durur. İzin verirsen Microsoft Clarity ile anonim tıklama ve kaydırma verisi toplarız; fikrin, notların ve raporların bu kayıtlarda gizlenir. İzni istediğin zaman tarayıcı verilerini silerek geri alabilirsin."
                  en="Your theme and language choice and, without an account, your recent research; these stay in your own browser only. If you allow it, we collect anonymous click and scroll data with Microsoft Clarity; your idea, notes and reports are hidden in these recordings. You can withdraw by clearing your browser data."
                />
              </li>
            </ul>
          </Part>

          <Part title={<L tr="Neden ve kimlerle?" en="Why, and with whom?" />}>
            <p>
              <L
                tr="Fikrin, araştırmayı yapmak için yapay zekâ sağlayıcımıza (Google Gemini) ve web arama sağlayıcımıza (Tavily) gönderilir. Site Vercel üzerinde çalışır; hesaplar ve kayıtlı araştırmalar Supabase'te saklanır. Verilerini reklam için kullanmayız ve kimseye satmayız."
                en="Your idea is sent to our AI provider (Google Gemini) and our web search provider (Tavily) to run the research. The site runs on Vercel; accounts and saved research are stored in Supabase. We never use your data for ads or sell it."
              />
            </p>
          </Part>

          <Part title={<L tr="Ne kadar süre saklıyoruz?" en="How long do we keep it?" />}>
            <p>
              <L
                tr="Giriş yaptığında araştırmaların varsayılan olarak hesabına kaydedilir; araştırma formundaki kutuyu kapatırsan o araştırma sunucuda saklanmaz. Kaydettiklerini istediğin zaman geçmişinden silebilirsin; hesabının tamamen silinmesini de isteyebilirsin."
                en="When you are signed in, research is saved to your account by default; if you turn off the switch in the form, that research is not stored on the server. You can delete saved research from your history at any time, and you can ask us to delete your account completely."
              />
            </p>
          </Part>

          <Part title={<L tr="Hakların" en="Your rights" />}>
            <p>
              <L
                tr="Hakkında tuttuğumuz veriyi öğrenme, düzeltme ve silinmesini isteme hakkın var (KVKK md. 11). Bunun için bize Instagram üzerinden yazabilirsin:"
                en="You can ask what data we hold about you, have it corrected or deleted (Turkish KVKK art. 11, GDPR). Write to us on Instagram:"
              />{" "}
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-brand underline underline-offset-4"
              >
                @rivalfolio
              </a>
            </p>
          </Part>

          <p className="text-xs text-ink-faint">
            <L tr="Son güncelleme: Aralık 2026" en="Last updated: December 2026" />
          </p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}
