import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { L } from "@/components/i18n/Language";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { INSTAGRAM_URL, ROUTES, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Kullanım koşulları — ${SITE_NAME}`,
  description: "Rivalfolio'yu kullanırken bilmen gerekenler: sonuçların sınırları, hesap ve kullanım kuralları.",
};

function Part({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-6">
      <h2 className="font-display text-2xl font-bold tracking-tight text-ink">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-7 text-ink-soft">{children}</div>
    </section>
  );
}

const LINK = "font-semibold text-brand underline underline-offset-4";

/** Plain-language terms of use (same layout as the privacy page). */
export default function TermsPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="flex-1">
        <article className="mx-auto max-w-3xl space-y-8 px-4 py-12 sm:px-6 sm:py-16">
          <header>
            <p className="font-mono text-xs tracking-wider text-ink-faint">
              <L tr="KULLANIM KOŞULLARI" en="TERMS OF USE" />
            </p>
            <h1 className="mt-2 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl">
              <L tr="Kullanmadan önce" en="Before you start" />
            </h1>
            <p className="mt-3 text-ink-soft">
              <L
                tr="Kısaca: Rivalfolio araştırmana yardım eder, kararı sen verirsin. Sonuçları kaynaklarından kontrol et."
                en="In short: Rivalfolio helps you research, you make the decision. Check the results against their sources."
              />
            </p>
          </header>

          <Part title={<L tr="Rivalfolio nedir?" en="What is Rivalfolio?" />}>
            <p>
              <L
                tr="Rivalfolio, girişim ve dükkân fikirleri için yapay zekâ ve web aramasıyla araştırma raporu hazırlayan bir öğrenci projesidir. Beta aşamasındadır: özellikler değişebilir, hizmet zaman zaman çalışmayabilir."
                en="Rivalfolio is a student project that prepares research reports for startup and shop ideas with AI and web search. It is in beta: features may change and the service may sometimes be unavailable."
              />
            </p>
          </Part>

          <Part title={<L tr="Sonuçların sınırları" en="Limits of the results" />}>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <L
                  tr="Raporları yapay zekâ yazar. Kaynak göstersek de yanlış, eksik ya da eski bilgi olabilir."
                  en="Reports are written by AI. Even with sources, information can be wrong, incomplete or out of date."
                />
              </li>
              <li>
                <L
                  tr="Raporlar yatırım, hukuk, vergi ya da finans tavsiyesi değildir ve bir fikrin tutacağını garanti etmez."
                  en="Reports are not investment, legal, tax or financial advice, and they do not guarantee that an idea will work."
                />
              </li>
              <li>
                <L
                  tr="Hibe tutarını, son başvuru tarihini ve gereken izinleri başvurmadan önce kurumun kendi sayfasından kontrol et."
                  en="Before you apply, check grant amounts, deadlines and required permits on the institution's own page."
                />
              </li>
              <li>
                <L
                  tr="Örnek rapor tek bir fikir için yapılmış bir araştırmadır; senin fikrinin sonucu değildir."
                  en="The sample report is research done for one idea; it is not a result for your idea."
                />
              </li>
            </ul>
          </Part>

          <Part title={<L tr="Hesap ve araştırma hakkı" en="Account and research credits" />}>
            <p>
              <L
                tr="Örnek raporu hesap açmadan görebilirsin. Gerçek araştırma için hesap gerekir; beta boyunca hesapları ekip onaylar ve araştırma sayısı sınırlıdır. Kalan hakkını çalışma alanında görürsün. Hesabının şifresini korumak senin sorumluluğundadır."
                en="You can see the sample report without an account. Real research needs an account; during the beta the team approves accounts and the number of researches is limited. Your remaining credits are shown in the workspace. Keeping your password safe is your responsibility."
              />
            </p>
          </Part>

          <Part title={<L tr="Kullanım kuralları" en="Rules of use" />}>
            <ul className="list-disc space-y-2 pl-5">
              <li>
                <L
                  tr="Başkasının gizli bilgisini, kişisel verileri ya da şifreleri fikir ve not kutularına yazma."
                  en="Do not write other people's confidential information, personal data or passwords in the idea and note boxes."
                />
              </li>
              <li>
                <L
                  tr="Araştırma sınırını aşmaya, siteye otomatik istek göndermeye ya da güvenliğini kırmaya çalışma."
                  en="Do not try to get around the research limit, send automated requests or break the site's security."
                />
              </li>
              <li>
                <L tr="Siteyi yasalara aykırı bir amaç için kullanma." en="Do not use the site for anything unlawful." />
              </li>
            </ul>
            <p>
              <L
                tr="Bu kurallara uymayan hesapları kapatabiliriz."
                en="We may close accounts that do not follow these rules."
              />
            </p>
          </Part>

          <Part title={<L tr="Fikrin ve raporların" en="Your idea and your reports" />}>
            <p>
              <L
                tr="Yazdığın fikir senindir; üzerinde hak iddia etmeyiz. Raporunu indirebilir, paylaşabilir ve başvurularında kullanabilirsin. Raporda bağlantı verilen sayfalar ve alıntılar kendi sahiplerine aittir. Verilerini nasıl işlediğimiz:"
                en="The idea you write is yours; we claim no rights to it. You can download and share your report and use it in your applications. The linked pages and quotes in a report belong to their owners. How we handle your data:"
              />{" "}
              <Link href={ROUTES.privacy} className={LINK}>
                <L tr="Gizlilik" en="Privacy" />
              </Link>
            </p>
          </Part>

          <Part title={<L tr="Değişiklikler ve iletişim" en="Changes and contact" />}>
            <p>
              <L
                tr="Bu koşulları güncellersek yeni hâlini ve tarihini bu sayfada yayımlarız. Soruların için bize Instagram üzerinden yaz:"
                en="If we update these terms, we publish the new version and its date on this page. For questions, write to us on Instagram:"
              />{" "}
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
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
