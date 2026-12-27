import { NextResponse } from 'next/server';
import { getLocalStore } from '@/lib/db/localStore';
import { notifyRoomUpdate } from '@/lib/realtime/roomEvents';
import { getWorldCartridge, listWorldCartridges } from '@/lib/worlds/registry';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const rawCode = searchParams.get('code');

    if (!rawCode) {
      return NextResponse.json({ worlds: listWorldCartridges() });
    }

    const store = getLocalStore();
    const room = store.getRoomByCode(rawCode);
    if (!room) {
      return NextResponse.json(
        { error: 'Nie znaleziono pokoju o podanym kodzie.' },
        { status: 404 }
      );
    }

    const cartridge = getWorldCartridge(room.world_id);
    if (!cartridge) {
      return NextResponse.json(
        { error: `Brak kartridża świata: ${room.world_id}` },
        { status: 500 }
      );
    }

    return NextResponse.json({
      room,
      players: store.listRoomPlayers(room.id),
      messages: store.listRoomMessages(room.id),
      cartridge,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Nieoczekiwany błąd serwera.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = body.action;
    const store = getLocalStore();

    if (action === 'create') {
      const worldId = typeof body.worldId === 'string' ? body.worldId.trim() : '';
      const cartridge = getWorldCartridge(worldId);

      if (!cartridge) {
        return NextResponse.json({ error: 'Wybrany świat nie istnieje.' }, { status: 400 });
      }

      const room = store.createRoom(cartridge);
      return NextResponse.json({ room, cartridge }, { status: 201 });
    }

    if (action === 'join') {
      const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
      const characterId = typeof body.characterId === 'string' ? body.characterId.trim() : '';
      const playerName = typeof body.playerName === 'string' ? body.playerName.trim() : '';

      if (!code || !characterId || !playerName) {
        return NextResponse.json(
          { error: 'Wymagane pola: code, characterId oraz playerName.' },
          { status: 400 }
        );
      }

      const room = store.getRoomByCode(code);
      if (!room) {
        return NextResponse.json({ error: 'Pokój o podanym kodzie nie istnieje.' }, { status: 404 });
      }

      const cartridge = getWorldCartridge(room.world_id);
      if (!cartridge) {
        return NextResponse.json(
          { error: `Brak kartridża świata: ${room.world_id}` },
          { status: 500 }
        );
      }

      const character = cartridge.characters.find((c) => c.id === characterId);
      if (!character) {
        return NextResponse.json(
          { error: 'Wybrana postać nie istnieje w tym świecie.' },
          { status: 400 }
        );
      }

      const player = store.joinPlayer({
        roomId: room.id,
        characterId: character.id,
        playerName,
        maxHp: character.max_hp,
      });

      notifyRoomUpdate(room.id);
      return NextResponse.json({ room, player, cartridge }, { status: 200 });
    }

    return NextResponse.json(
      { error: 'Nieobsługiwana akcja (dozwolone: create, join).' },
      { status: 400 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Nieoczekiwany błąd serwera.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
