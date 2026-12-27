import { NextResponse } from 'next/server';
import { getLocalStore } from '@/lib/db/localStore';
import { notifyRoomUpdate } from '@/lib/realtime/roomEvents';

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
    const currentHp = body.currentHp;

    if (!playerId || typeof currentHp !== 'number' || !Number.isFinite(currentHp)) {
      return NextResponse.json(
        { error: 'Wymagane pola: playerId (string) oraz currentHp (number).' },
        { status: 400 }
      );
    }

    const store = getLocalStore();
    const player = store.updatePlayerHp(playerId, currentHp);
    if (!player) {
      return NextResponse.json({ error: 'Nie znaleziono gracza.' }, { status: 404 });
    }

    notifyRoomUpdate(player.room_id);
    return NextResponse.json({ player });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Nieoczekiwany błąd serwera.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
