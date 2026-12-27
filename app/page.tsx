import { HomeHeader } from '@/components/home-header';
import { LobbyClient } from '@/components/lobby-client';

export default function HomePage() {
  return (
    <main className="flex-1 mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 sm:py-10">
      <HomeHeader />
      <LobbyClient />
    </main>
  );
}
