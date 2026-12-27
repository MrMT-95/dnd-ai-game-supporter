import { HomeHeader } from '@/components/home-header';
import { LobbyClient } from '@/components/lobby-client';
import { LobbyFooter } from '@/components/lobby-footer';

export default function HomePage() {
  return (
    <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10 flex flex-col">
      <HomeHeader />
      <div className="flex-1">
        <LobbyClient />
      </div>
      <LobbyFooter />
    </main>
  );
}
