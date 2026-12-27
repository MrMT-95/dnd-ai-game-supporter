import type { Metadata, Viewport } from 'next';
import { Cinzel, Geist, Geist_Mono } from 'next/font/google';
import { LanguageProvider } from '@/components/language-provider';
import './globals.css';

const cinzel = Cinzel({
  variable: '--font-display',
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '600', '700'],
});

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin', 'latin-ext'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin', 'latin-ext'],
});

export const metadata: Metadata = {
  title: 'Kroniki Stołu — Hybrydowy Mistrz Gry',
  description:
    'Silnik GM-less do gier fabularnych na żywo: wyrocznia, narrator AI i reżyser fizycznego stołu.',
};

export const viewport: Viewport = {
  themeColor: '#0c0e13',
  colorScheme: 'dark',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="pl"
      className={`dark ${cinzel.variable} ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-void text-parchment font-sans selection:bg-gold/30 selection:text-parchment">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
