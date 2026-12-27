'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useSyncExternalStore,
} from 'react';
import {
  TRANSLATIONS,
  type Locale,
  type Translations,
} from '@/lib/i18n/translations';

const LOCALE_STORAGE_KEY = 'chronicles-locale';
const LOCALE_CHANGE_EVENT = 'chronicles-locale-change';

function readStoredLocale(): Locale {
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return raw === 'en' ? 'en' : 'pl';
  } catch {
    return 'pl';
  }
}

function subscribeLocale(onChange: () => void): () => void {
  window.addEventListener('storage', onChange);
  window.addEventListener(LOCALE_CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener('storage', onChange);
    window.removeEventListener(LOCALE_CHANGE_EVENT, onChange);
  };
}

interface LanguageContextValue {
  locale: Locale;
  setLocale: (next: Locale) => void;
  t: Translations;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: 'pl',
  setLocale: () => {},
  t: TRANSLATIONS.pl,
});

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const locale = useSyncExternalStore<Locale>(
    subscribeLocale,
    readStoredLocale,
    () => 'pl',
  );

  const setLocale = useCallback((next: Locale) => {
    try {
      window.localStorage.setItem(LOCALE_STORAGE_KEY, next);
      window.dispatchEvent(new Event(LOCALE_CHANGE_EVENT));
    } catch {
      // Ignore storage errors in restricted environments.
    }
  }, []);

  useEffect(() => {
    try {
      document.documentElement.lang = locale;
      document.title = TRANSLATIONS[locale].meta.title;
    } catch {
      // Ignore DOM access errors.
    }
  }, [locale]);

  return (
    <LanguageContext.Provider
      value={{ locale, setLocale, t: TRANSLATIONS[locale] }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
