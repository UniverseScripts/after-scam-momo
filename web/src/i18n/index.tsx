import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { Fact, Lang } from "../api/types";
import { en } from "./en";
import { vi, type Key } from "./vi";

const DICTS: Record<Lang, Record<Key, string>> = { vi, en };
const STORAGE_KEY = "postscam.lang";
const TZ = "Asia/Ho_Chi_Minh";

function readLang(): Lang {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved === "en" || saved === "vi" ? saved : "vi";
  } catch {
    return "vi";
  }
}

function saveLang(lang: Lang): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Private mode or blocked storage: the choice just won't persist.
  }
}

type Vars = Record<string, string | number>;

interface I18n {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (key: Key, vars?: Vars) => string;
  /** Translate a key built from an API code, e.g. `reason.asks_fee`. Falls back to the raw code. */
  tc: (prefix: string, code: string, vars?: Vars) => string;
  money: (amount: number) => string;
  dateTime: (iso: string) => string;
  time: (iso: string) => string;
  date: (iso: string) => string;
  factValue: (fact: Fact) => string;
}

const Ctx = createContext<I18n | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(readLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = `${DICTS[lang]["app.title"]} · prototype`;
  }, [lang]);

  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    saveLang(next);
  }, []);

  const value = useMemo<I18n>(() => {
    const dict = DICTS[lang];
    const fill = (text: string, vars?: Vars) =>
      vars ? text.replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m)) : text;
    const t = (key: Key, vars?: Vars) => fill(dict[key] ?? key, vars);
    const tc = (prefix: string, code: string, vars?: Vars) => {
      const key = `${prefix}.${code}` as Key;
      return key in dict ? fill(dict[key], vars) : code;
    };
    const locale = lang === "vi" ? "vi-VN" : "en-GB";
    const moneyFmt = new Intl.NumberFormat(locale, { style: "currency", currency: "VND", maximumFractionDigits: 0 });
    const dtFmt = new Intl.DateTimeFormat(locale, {
      timeZone: TZ,
      hour: "2-digit",
      minute: "2-digit",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
    const tFmt = new Intl.DateTimeFormat(locale, { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
    const dFmt = new Intl.DateTimeFormat(locale, { timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric" });
    const money = (amount: number) => moneyFmt.format(amount);
    const dateTime = (iso: string) => dtFmt.format(new Date(iso));
    const time = (iso: string) => tFmt.format(new Date(iso));
    const date = (iso: string) => dFmt.format(new Date(iso));
    const factValue = (fact: Fact) => {
      if (fact.kind === "money") return money(Number(fact.value));
      if (fact.kind === "datetime") return dateTime(String(fact.value));
      if (fact.kind === "code") return tc("code", String(fact.value));
      return String(fact.value);
    };
    return { lang, setLang, t, tc, money, dateTime, time, date, factValue };
  }, [lang, setLang]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useI18n outside LangProvider");
  return ctx;
}

export type { Key };
