'use client';

import Image from 'next/image';
import { ArrowUpRight, Coffee } from 'lucide-react';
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

      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-2 text-muted">
          {locale === 'en' ? 'Created by' : 'Stworzone przez'}
          <a
            href="https://mateusztarczynski.pl/"
            target="_blank"
            rel="noopener noreferrer"
            title="mateusztarczynski.pl"
            aria-label={
              locale === 'en'
                ? 'Created by Mateusz Tarczyński — open portfolio in a new tab'
                : 'Stworzone przez Mateusz Tarczyński — otwórz portfolio w nowej karcie'
            }
            className="inline-flex items-center gap-1 rounded-full border border-brass/80 bg-white/5 py-1 pl-1 pr-2 text-parchment hover:border-sky-400/50 hover:bg-white/10 transition-colors"
          >
            <Image
              src="/author-mt-logo.png"
              alt=""
              width={20}
              height={20}
              sizes="20px"
              className="size-5 rounded-full object-cover shrink-0"
            />
            <ArrowUpRight className="size-3" aria-hidden="true" />
          </a>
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
      </div>
    </footer>
  );
}
