'use client';

import { Globe } from 'lucide-react';
import { useLanguage } from '@/components/language-provider';
import type { Locale } from '@/lib/i18n/translations';

const LOCALES: readonly Locale[] = ['pl', 'en'];

export function LanguageSwitcher() {
  const { locale, setLocale, t } = useLanguage();

  return (
    <div
      role="group"
      aria-label={t.language.ariaLabel}
      className="inline-flex items-center gap-1 rounded-lg border border-brass bg-surface/90 p-1"
    >
      <Globe className="ml-1.5 size-3.5 text-gold" aria-hidden="true" />
      {LOCALES.map((code) => {
        const active = locale === code;
        return (
          <button
            key={code}
            type="button"
            aria-pressed={active}
            onClick={() => setLocale(code)}
            className={`min-h-7 rounded-md px-2 py-0.5 font-mono text-xs font-semibold uppercase transition-colors cursor-pointer ${
              active
                ? 'bg-gold text-void'
                : 'text-muted hover:text-parchment hover:bg-elevated'
            }`}
          >
            {t.language[code]}
          </button>
        );
      })}
    </div>
  );
}
