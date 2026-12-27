import { Suspense } from 'react';
import { PlayerController } from '@/components/player-controller';

interface PlayPageProps {
  params: Promise<{ code: string }>;
}

async function PlayRouteContent({ params }: PlayPageProps) {
  const { code } = await params;
  return <PlayerController roomCode={decodeURIComponent(code)} />;
}

function PlayFallback() {
  return (
    <main className="max-w-xl mx-auto min-h-dvh flex flex-col items-center justify-center px-4 text-center">
      <p className="font-display text-lg text-gold">Wczytywanie kontrolera gracza...</p>
    </main>
  );
}

export default function PlayPage({ params }: PlayPageProps) {
  return (
    <Suspense fallback={<PlayFallback />}>
      <PlayRouteContent params={params} />
    </Suspense>
  );
}
