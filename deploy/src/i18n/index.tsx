import { useConvexAuth, useMutation, useQuery } from "convex/react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { api } from "../../convex/_generated/api";
import { dictionaries, type Language, type TranslationKey } from "./dictionaries";

export type { Language, TranslationKey };

const STORAGE_KEY = "mckinsead-lang";
const PREF_KEY = "uiLanguage";

function isLanguage(value: unknown): value is Language {
  return value === "en" || value === "fr";
}

function initialLanguage(): Language {
  if (typeof window !== "undefined") {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (isLanguage(stored)) return stored;
    if (window.navigator.language?.toLowerCase().startsWith("fr")) return "fr";
  }
  return "en";
}

export interface LanguageContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  locale: string;
  t: (key: TranslationKey, vars?: Record<string, string | number>) => string;
  formatDate: (value: number | Date, options?: Intl.DateTimeFormatOptions) => string;
  formatNumber: (value: number, options?: Intl.NumberFormatOptions) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>(initialLanguage);
  const { isAuthenticated } = useConvexAuth();
  const profileLang = useQuery(
    api.userPreferences.get,
    isAuthenticated ? { key: PREF_KEY } : "skip",
  );
  const setPref = useMutation(api.userPreferences.set);
  const userChoseRef = useRef(false);

  // Profile preference wins over browser default once loaded, unless the
  // user has already toggled in this session.
  useEffect(() => {
    if (!userChoseRef.current && isLanguage(profileLang) && profileLang !== lang) {
      setLangState(profileLang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
    window.localStorage.setItem(STORAGE_KEY, lang);
  }, [lang]);

  const setLang = useCallback(
    (next: Language) => {
      userChoseRef.current = true;
      setLangState(next);
      if (isAuthenticated) {
        setPref({ key: PREF_KEY, value: next }).catch(() => {
          // localStorage still persists the choice if the profile write fails.
        });
      }
    },
    [isAuthenticated, setPref],
  );

  const value = useMemo<LanguageContextValue>(() => {
    const locale = lang === "fr" ? "fr-FR" : "en-GB";
    const t = (key: TranslationKey, vars?: Record<string, string | number>) => {
      let text: string = dictionaries[lang][key] ?? dictionaries.en[key] ?? key;
      if (vars) {
        for (const [name, val] of Object.entries(vars)) {
          text = text.replaceAll(`{${name}}`, String(val));
        }
      }
      return text;
    };
    return {
      lang,
      setLang,
      locale,
      t,
      formatDate: (v, options) =>
        new Intl.DateTimeFormat(locale, options ?? { dateStyle: "medium" }).format(
          v instanceof Date ? v : new Date(v),
        ),
      formatNumber: (v, options) => new Intl.NumberFormat(locale, options).format(v),
    };
  }, [lang, setLang]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

const fallbackValue: LanguageContextValue = {
  lang: "en",
  setLang: () => {},
  locale: "en-GB",
  t: (key, vars) => {
    let text: string = dictionaries.en[key] ?? key;
    if (vars) {
      for (const [name, val] of Object.entries(vars)) {
        text = text.replaceAll(`{${name}}`, String(val));
      }
    }
    return text;
  },
  formatDate: (v, options) =>
    new Intl.DateTimeFormat("en-GB", options ?? { dateStyle: "medium" }).format(
      v instanceof Date ? v : new Date(v),
    ),
  formatNumber: (v, options) => new Intl.NumberFormat("en-GB", options).format(v),
};

export function useLanguage(): LanguageContextValue {
  // Fall back to English outside the provider (SSR tests, error boundary).
  return useContext(LanguageContext) ?? fallbackValue;
}
