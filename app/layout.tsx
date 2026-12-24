import type { Metadata } from "next";
import { DM_Mono, Fraunces, Instrument_Sans } from "next/font/google";

import { AnalyticsConsent } from "@/components/site/AnalyticsConsent";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

import "./globals.css";

/** UI text. */
const instrumentSans = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin", "latin-ext"],
});

/** Headlines and research summaries (editorial voice). */
const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin", "latin-ext"],
  style: ["normal", "italic"],
});

/** Labels, reference numbers, source domains, durations. */
const dmMono = DM_Mono({
  variable: "--font-dm-mono",
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: `${SITE_NAME} — İlk girişimin için yapay zekâ araştırması`,
  description: SITE_DESCRIPTION,
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "tr_TR",
    title: `${SITE_NAME} — Fikrini anlat. İşe yarar mı, öğren`,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // `data-theme` is corrected by the inline script before first paint, so the
    // server value ("light") may differ from the DOM React hydrates into.
    <html
      lang="tr"
      data-theme="light"
      suppressHydrationWarning
      className={`${instrumentSans.variable} ${fraunces.variable} ${dmMono.variable} h-full scroll-smooth antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-full flex-col">
        {children}
        <AnalyticsConsent />
      </body>
    </html>
  );
}
