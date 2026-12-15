"use client";

import { useState, useSyncExternalStore } from "react";

import { useLang } from "@/components/i18n/Language";

type Tr = { tr: string; en: string };

const WHAT: Tr[] = [
  { tr: "Mobil uygulama", en: "Mobile app" },
  { tr: "Web sitesi / platform", en: "Website / platform" },
  { tr: "Fiziksel ürün", en: "Physical product" },
  { tr: "Hizmet", en: "Service" },
];

const WHO: Tr[] = [
  { tr: "Üniversite öğrencileri", en: "University students" },
  { tr: "Küçük işletmeler", en: "Small businesses" },
  { tr: "Ebeveynler", en: "Parents" },
  { tr: "Çiftçiler", en: "Farmers" },
  { tr: "Yaşlılar", en: "Older people" },
  { tr: "Çalışanlar", en: "Employees" },
];

const UNSURE: Tr = { tr: "Emin değilim", en: "Not sure" };

/** Open by default until the visitor closes it once (then it stays a link). */
const CLOSED_KEY = "rivalfolio:idea-helper-closed";
const closedListeners = new Set<() => void>();
function readClosed(): boolean {
  try {
    return window.localStorage.getItem(CLOSED_KEY) === "1";
  } catch {
    return false;
  }
}
function writeClosed(closed: boolean) {
  try {
    if (closed) window.localStorage.setItem(CLOSED_KEY, "1");
    else window.localStorage.removeItem(CLOSED_KEY);
  } catch {
    /* storage blocked */
  }
  closedListeners.forEach((l) => l());
}
function subscribeClosed(l: () => void) {
  closedListeners.add(l);
  return () => closedListeners.delete(l);
}

const CHIP =
  "rounded-full border px-3 py-1 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-60";

/**
 * "Not sure what to write?": three short questions with ready answers to pick,
 * turned into one sentence for the idea box. Every answer may be "not sure";
 * the report then shows possible customer groups (market tab).
 */
export function IdeaHelper({
  disabled,
  ideaEmpty,
  onUse,
}: {
  disabled: boolean;
  /** The helper starts open only while the idea box is empty. */
  ideaEmpty: boolean;
  onUse: (text: string) => void;
}) {
  const { lang, t } = useLang();
  const closed = useSyncExternalStore(subscribeClosed, readClosed, () => true);
  const [manual, setManual] = useState<boolean | null>(null);
  const open = manual ?? (!closed && ideaEmpty);
  const setOpen = (value: boolean) => {
    setManual(value);
    writeClosed(!value);
  };
  const [what, setWhat] = useState("");
  const [who, setWho] = useState("");
  const [problem, setProblem] = useState("");

  const pick = (item: Tr) => item[lang];
  const unsure = pick(UNSURE);

  function compose(): string {
    const parts: string[] = [];
    if (what && what !== unsure) parts.push(t(`Bir ${what.toLocaleLowerCase("tr")} geliştirmek istiyorum.`, `I want to build a ${what.toLowerCase()}.`));
    if (problem.trim()) parts.push(t(`Çözdüğü sorun: ${problem.trim()}`, `The problem it solves: ${problem.trim()}`).replace(/([^.!?])$/, "$1."));
    if (who && who !== unsure) parts.push(t(`Hedef kullanıcılar: ${who.toLocaleLowerCase("tr")}.`, `Target users: ${who.toLowerCase()}.`));
    return parts.join(" ");
  }

  const sentence = compose();

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand underline underline-offset-4 disabled:opacity-60"
      >
        <span aria-hidden>✦</span>
        {t("Ne yazacağını bilmiyor musun? 3 soruyla birlikte yazalım", "Not sure what to write? Let's write it with 3 questions")}
      </button>
    );
  }

  const chips = (items: Tr[], value: string, set: (v: string) => void) => (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {[...items, UNSURE].map((item) => {
        const label = pick(item);
        const on = value === label;
        return (
          <button
            key={item.en}
            type="button"
            aria-pressed={on}
            disabled={disabled}
            onClick={() => set(on ? "" : label)}
            className={`${CHIP} ${on ? "border-brand bg-brand text-brand-ink" : "border-line-strong bg-surface text-ink-soft hover:border-brand hover:text-brand"}`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="mt-4 rounded-ctl border border-line bg-surface-2 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-bold text-ink">{t("3 soruyla fikrini yazalım", "Write your idea with 3 questions")}</p>
        <button
          type="button"
          onClick={() => setOpen(false)}
          aria-label={t("Yardımı kapat", "Close the helper")}
          className="-mt-1 text-lg leading-none text-ink-faint hover:text-ink"
        >
          ×
        </button>
      </div>

      <fieldset className="mt-3">
        <legend className="text-xs font-semibold text-ink">1. {t("Ne yapmak istiyorsun?", "What do you want to make?")}</legend>
        {chips(WHAT, what, setWhat)}
      </fieldset>

      <div className="mt-4">
        <label htmlFor="idea-problem" className="text-xs font-semibold text-ink">
          2. {t("Hangi sorunu çözüyor?", "Which problem does it solve?")}
        </label>
        <p className="text-xs text-ink-faint">
          {t("İpucu: İnsanlar bugün neyi zor, pahalı ya da yavaş yapıyor?", "Hint: what do people find hard, costly or slow today?")}
        </p>
        <input
          data-clarity-mask="true"
          id="idea-problem"
          value={problem}
          maxLength={200}
          disabled={disabled}
          onChange={(e) => setProblem(e.target.value)}
          placeholder={t("Örn: bitki hastalığını fark etmek geç oluyor", "E.g. plant diseases are noticed too late")}
          className="mt-2 block w-full rounded-ctl border border-line-strong bg-surface px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-brand"
        />
      </div>

      <fieldset className="mt-4">
        <legend className="text-xs font-semibold text-ink">3. {t("Kimin için?", "Who is it for?")}</legend>
        {chips(WHO, who, setWho)}
        {who === unsure && (
          <p className="mt-2 text-xs leading-5 text-ink-soft">
            {t(
              "Sorun değil. Rapordaki Pazar sekmesi fikrine uygun müşteri gruplarını gösterir.",
              "No problem. The Market tab of the report shows customer groups that fit your idea.",
            )}
          </p>
        )}
      </fieldset>

      {sentence && (
        <div className="mt-4 border-t border-line pt-3">
          <p className="text-xs text-ink-faint">{t("Kutuya eklenecek:", "Will be added to the box:")}</p>
          <p className="mt-1 text-sm text-ink">{sentence}</p>
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onUse(sentence);
              setManual(false);
            }}
            className="mt-3 rounded-ctl border border-line-strong bg-brand px-4 py-2 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5"
          >
            {t("Fikir kutusuna ekle", "Add to the idea box")}
          </button>
        </div>
      )}
    </div>
  );
}
