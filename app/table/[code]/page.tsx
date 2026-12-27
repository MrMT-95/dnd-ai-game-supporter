import { Suspense } from 'react';
import { TableDirector } from '@/components/table-director';

interface TablePageProps {
  params: Promise<{ code: string }>;
}

async function TableRouteContent({ params }: TablePageProps) {
  const { code } = await params;
  return <TableDirector roomCode={decodeURIComponent(code)} />;
}

function TableFallback() {
  return (
    <main className="min-h-dvh flex items-center justify-center px-6 text-center">
      <p className="font-display text-2xl text-gold">
        Przygotowywanie ekranu stołu...
      </p>
    </main>
  );
}

export default function TablePage({ params }: TablePageProps) {
  return (
    <Suspense fallback={<TableFallback />}>
      <TableRouteContent params={params} />
    </Suspense>
  );
}
