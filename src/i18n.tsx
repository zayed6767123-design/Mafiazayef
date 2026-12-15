import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AppLang = 'ar' | 'en';

interface LanguageContextValue {
  lang: AppLang;
  isEn: boolean;
  setLang: (lang: AppLang) => void;
  toggleLang: () => void;
  tr: (arText: string, enText: string) => string;
}

const STORAGE_KEY = 'suspect_lang';

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ar',
  isEn: false,
  setLang: () => {},
  toggleLang: () => {},
  tr: (arText) => arText,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<AppLang>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === 'en' ? 'en' : 'ar';
    } catch {
      return 'ar';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage failure
    }
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    }
  }, [lang]);

  const setLang = useCallback((next: AppLang) => {
    setLangState(next);
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === 'ar' ? 'en' : 'ar'));
  }, []);

  const tr = useCallback(
    (arText: string, enText: string) => (lang === 'en' ? enText : arText),
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, isEn: lang === 'en', setLang, toggleLang, tr }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}
