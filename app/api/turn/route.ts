import { NextResponse } from 'next/server';
import { compressWorldState, generateGmTurn } from '@/lib/ai/gmClient';
import { getLocalStore } from '@/lib/db/localStore';
import { OracleEngine } from '@/lib/oracle/OracleEngine';
import { notifyRoomUpdate } from '@/lib/realtime/roomEvents';
import { getWorldCartridge } from '@/lib/worlds/registry';
import type { OracleLikelihood, TurnRequestPayload } from '@/types/game';

const VALID_LIKELIHOODS = new Set<OracleLikelihood>(['unlikely', 'even', 'likely']);

function parseTurnPayload(raw: unknown): TurnRequestPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;

  const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
  const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
  const actionText = typeof body.actionText === 'string' ? body.actionText.trim() : '';

  if (!roomId || !playerId || !actionText) return null;

  const diceRoll =
    typeof body.diceRoll === 'number' &&
    Number.isFinite(body.diceRoll) &&
    Number.isInteger(body.diceRoll) &&
    body.diceRoll >= 1 &&
    body.diceRoll <= 20
      ? body.diceRoll
      : null;

  const askOracleLikelihood =
    typeof body.askOracleLikelihood === 'string' &&
    VALID_LIKELIHOODS.has(body.askOracleLikelihood as OracleLikelihood)
      ? (body.askOracleLikelihood as OracleLikelihood)
      : null;

  const requestNewScene = Boolean(body.requestNewScene);
  const language = body.language === 'en' ? 'en' : 'pl';

  return {
    roomId,
    playerId,
    actionText,
    diceRoll,
    askOracleLikelihood,
    requestNewScene,
    language,
  };
}

export async function POST(request: Request) {
  let lockedRoomId: string | null = null;
  let lockReleased = false;

  try {
    const payload = parseTurnPayload(await request.json());
    if (!payload) {
      return NextResponse.json(
        { error: 'Wymagane pola: roomId, playerId oraz niepusty actionText.' },
        { status: 400 }
      );
    }

    const store = getLocalStore();
    const lockResult = store.tryLockRoom(payload.roomId);

    if (lockResult.status === 'not_found') {
      return NextResponse.json({ error: 'Pokój nie istnieje.' }, { status: 404 });
    }
    if (lockResult.status === 'busy') {
      return NextResponse.json(
        { error: 'Mistrz Gry już przetwarza poprzednią akcję. Poczekaj chwilę.' },
        { status: 409 }
      );
    }

    const room = lockResult.room;
    lockedRoomId = room.id;
    notifyRoomUpdate(room.id);

    const cartridge = getWorldCartridge(room.world_id);
    if (!cartridge) {
      throw new Error(`Brak kartridża świata: ${room.world_id}`);
    }

    const players = store.listRoomPlayers(room.id);
    const recentMessages = store.listRecentMessages(room.id, 8);

    const actingPlayer = players.find((p) => p.id === payload.playerId);
    if (!actingPlayer) {
      return NextResponse.json({ error: 'Gracz nie należy do tego pokoju.' }, { status: 404 });
    }

    const actingCharacter = cartridge.characters.find((c) => c.id === actingPlayer.character_id);
    const actingCharacterName = actingCharacter?.name ?? actingPlayer.character_id;

    const oracleContext = OracleEngine.evaluateTurn(payload, room, cartridge);

    const gmTurn = await generateGmTurn({
      cartridge,
      room,
      players,
      recentMessages,
      actingPlayerName: actingPlayer.player_name,
      actingCharacterName,
      actionText: payload.actionText,
      diceRoll: payload.diceRoll,
      oracleContext,
      language: payload.language,
    });

    const nextWorldState = await compressWorldState({
      previousState: room.world_state,
      tableSetup: gmTurn.table_setup,
      narration: gmTurn.narration,
      actionText: payload.actionText,
      cartridge,
      language: payload.language,
    });

    const nextTurnNumber = room.turn_count + 1;
    const rollPrefix = payload.language === 'en' ? 'd20 roll' : 'Rzut k20';
    const playerContent =
      typeof payload.diceRoll === 'number'
        ? `${payload.actionText} [${rollPrefix}: ${payload.diceRoll}]`
        : payload.actionText;

    const nextChaos = Math.max(1, Math.min(9, room.chaos_factor + gmTurn.chaos_delta));
    const canAdvanceAct =
      (room.act === 1 && nextTurnNumber >= 4) ||
      (room.act === 2 && nextTurnNumber >= 8);
    const nextAct = Math.max(
      1,
      Math.min(3, room.act + (gmTurn.advance_act && canAdvanceAct ? 1 : 0))
    );

    const committed = store.commitTurn({
      roomId: room.id,
      nextTurnNumber,
      playerSenderName: `${actingCharacterName} (${actingPlayer.player_name})`,
      playerContent,
      gmNarration: gmTurn.narration,
      oracleMeta: {
        ...oracleContext,
        previous_room_state: {
          chaos_factor: room.chaos_factor,
          act: room.act,
          world_state: room.world_state,
          last_table_setup: room.last_table_setup,
        },
        suggested_actions: gmTurn.suggested_actions,
      },
      tableSetup: gmTurn.table_setup,
      requestedRoll: gmTurn.requested_roll,
      nextChaos,
      nextAct,
      nextWorldState,
    });

    lockReleased = true;
    notifyRoomUpdate(room.id);

    return NextResponse.json({
      room: committed.room,
      playerMessage: committed.playerMessage,
      gmMessage: committed.gmMessage,
      oracle: oracleContext,
      turn: gmTurn,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Błąd przetwarzania tury.';
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    if (lockedRoomId && !lockReleased) {
      try {
        getLocalStore().unlockRoom(lockedRoomId);
        notifyRoomUpdate(lockedRoomId);
      } catch {
        // Best-effort unlock; avoid masking the original error response.
      }
    }
  }
}
