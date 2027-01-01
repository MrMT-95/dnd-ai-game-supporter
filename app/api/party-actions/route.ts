import { NextResponse } from 'next/server';
import { getLocalStore } from '@/lib/db/localStore';
import { notifyRoomUpdate } from '@/lib/realtime/roomEvents';
import { getWorldCartridge } from '@/lib/worlds/registry';
import type { DiceType, OracleLikelihood, PendingPartyAction } from '@/types/game';

const VALID_LIKELIHOODS = new Set<OracleLikelihood>(['unlikely', 'even', 'likely']);
const DICE_MAX_SIDES: Record<DiceType, number> = {
  d4: 4,
  d6: 6,
  d8: 8,
  d10: 10,
  d12: 12,
  d20: 20,
  d100: 100,
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const action = typeof body.action === 'string' ? body.action : 'queue';
    const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';

    if (!roomId) {
      return NextResponse.json({ error: 'Wymagane pole: roomId.' }, { status: 400 });
    }

    const store = getLocalStore();
    const room = store.getRoomById(roomId);
    if (!room) {
      return NextResponse.json({ error: 'Pokój nie istnieje.' }, { status: 404 });
    }

    if (action === 'clear') {
      const updated = store.clearPendingActions(roomId);
      notifyRoomUpdate(roomId);
      return NextResponse.json({ room: updated });
    }

    const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
    if (!playerId) {
      return NextResponse.json({ error: 'Wymagane pole: playerId.' }, { status: 400 });
    }

    if (action === 'remove') {
      const updated = store.removePendingAction(roomId, playerId);
      notifyRoomUpdate(roomId);
      return NextResponse.json({ room: updated });
    }

    const actionText = typeof body.actionText === 'string' ? body.actionText.trim() : '';
    if (!actionText) {
      return NextResponse.json(
        { error: 'Opisz akcję swojej postaci przed dodaniem do rundy.' },
        { status: 400 }
      );
    }

    const players = store.listRoomPlayers(roomId);
    const player = players.find((p) => p.id === playerId);
    if (!player) {
      return NextResponse.json(
        { error: 'Gracz nie należy do tego pokoju.' },
        { status: 404 }
      );
    }

    const cartridge = getWorldCartridge(room.world_id);
    const character = cartridge?.characters.find((c) => c.id === player.character_id);

    const rawDiceType =
      typeof body.diceType === 'string' ? body.diceType.trim().toLowerCase() : 'd20';
    const diceType: DiceType =
      rawDiceType in DICE_MAX_SIDES ? (rawDiceType as DiceType) : 'd20';
    const maxSides = DICE_MAX_SIDES[diceType];

    const diceRoll =
      typeof body.diceRoll === 'number' &&
      Number.isFinite(body.diceRoll) &&
      Number.isInteger(body.diceRoll) &&
      body.diceRoll >= 1 &&
      body.diceRoll <= maxSides
        ? body.diceRoll
        : null;

    const askOracleLikelihood =
      typeof body.askOracleLikelihood === 'string' &&
      VALID_LIKELIHOODS.has(body.askOracleLikelihood as OracleLikelihood)
        ? (body.askOracleLikelihood as OracleLikelihood)
        : null;

    const pending: PendingPartyAction = {
      playerId: player.id,
      characterId: player.character_id,
      characterName: character?.name ?? player.character_id,
      playerName: player.player_name,
      actionText,
      diceRoll,
      diceType: diceRoll !== null ? diceType : null,
      askOracleLikelihood,
      requestNewScene: Boolean(body.requestNewScene),
      submittedAt: new Date().toISOString(),
    };

    const updated = store.upsertPendingAction(roomId, pending);
    notifyRoomUpdate(roomId);
    return NextResponse.json({ room: updated });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Nieoczekiwany błąd serwera.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
