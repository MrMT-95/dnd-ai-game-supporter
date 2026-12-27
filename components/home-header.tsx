'use client';

import { Flame } from 'lucide-react';
import { useLanguage } from '@/components/language-provider';
import { LanguageSwitcher } from '@/components/language-switcher';

export function HomeHeader() {
  const { t } = useLanguage();

  return (
    <header className="mb-8 sm:mb-10 space-y-4">
      <div className="flex justify-end">
        <LanguageSwitcher />
      </div>
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 rounded-full border border-gold/35 bg-surface/90 px-3.5 py-1 text-xs font-medium uppercase tracking-[0.18em] text-gold">
          <Flame className="size-3.5" aria-hidden="true" />
          {t.meta.badge}
        </div>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-wide text-parchment">
          {t.meta.appName}
        </h1>
        <p className="mx-auto max-w-2xl text-sm sm:text-base text-muted leading-relaxed">
          {t.meta.subtitle}
        </p>
      </div>
    </header>
  );
}
