import { NextResponse } from 'next/server';
import { getLocalStore } from '@/lib/db/localStore';
import { notifyRoomUpdate } from '@/lib/realtime/roomEvents';

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
    const unlockOnly = Boolean(body.unlockOnly);

    if (!roomId) {
      return NextResponse.json({ error: 'Wymagane pole: roomId.' }, { status: 400 });
    }

    const result = getLocalStore().undoLastTurn(roomId, unlockOnly);

    if (result.status === 'not_found') {
      return NextResponse.json({ error: 'Pokój nie istnieje.' }, { status: 404 });
    }
    if (result.status === 'busy') {
      return NextResponse.json(
        { error: 'Trwa generowanie tury przez Mistrza Gry. Poczekaj chwilę przed cofnięciem.' },
        { status: 409 }
      );
    }

    notifyRoomUpdate(roomId);
    return NextResponse.json({ room: result.room });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Nieoczekiwany błąd serwera.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
