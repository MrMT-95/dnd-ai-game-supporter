'use client';

import { Coffee } from 'lucide-react';
import { useLanguage } from '@/components/language-provider';

export function LobbyFooter() {
  const { locale } = useLanguage();

  return (
    <footer className="mt-10 border-t border-brass/70 pt-6 flex flex-wrap items-center justify-between gap-3 text-xs text-muted">
      <span>
        {locale === 'en'
          ? 'Open-source hybrid GM-less RPG engine · Runs locally on your table'
          : 'Darmowy, open-source’owy silnik hybrydowego Mistrza Gry · Działa lokalnie przy stole'}
      </span>

      <a
        href="https://buymeacoffee.com/MrMT"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-3.5 py-1.5 text-xs font-semibold text-gold hover:bg-gold/20 hover:border-gold/70 transition-colors"
      >
        <Coffee className="size-3.5" aria-hidden="true" />
        {locale === 'en' ? 'Buy me a coffee' : 'Postaw mi kawę'}
      </a>
    </footer>
  );
}
