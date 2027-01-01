import { NextResponse } from 'next/server';
import {
  compressWorldState,
  generateGmTurn,
  type TurnMode,
} from '@/lib/ai/gmClient';
import {
  applyLootUpdates,
  resolvePhysicalMonsterAttack,
  syncCombatState,
} from '@/lib/combat/CombatEngine';
import { getLocalStore } from '@/lib/db/localStore';
import { OracleEngine } from '@/lib/oracle/OracleEngine';
import { notifyRoomUpdate } from '@/lib/realtime/roomEvents';
import { getWorldCartridge } from '@/lib/worlds/registry';
import type {
  DiceType,
  MonsterAttackInput,
  OracleLikelihood,
  PendingPartyAction,
  PlayerHpDelta,
  TurnRequestPayload,
  WorldState,
} from '@/types/game';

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

function parseMonsterAttack(raw: unknown): MonsterAttackInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const enemyId = typeof obj.enemyId === 'string' ? obj.enemyId.trim() : '';
  const targetPlayerId =
    typeof obj.targetPlayerId === 'string' ? obj.targetPlayerId.trim() : '';
  const attackRoll =
    typeof obj.attackRoll === 'number' &&
    Number.isInteger(obj.attackRoll) &&
    obj.attackRoll >= 1 &&
    obj.attackRoll <= 20
      ? obj.attackRoll
      : null;

  if (!enemyId || !targetPlayerId || attackRoll === null) return null;

  const rawDmgDice =
    typeof obj.damageDice === 'string' ? obj.damageDice.trim().toLowerCase() : 'd6';
  const damageDice: DiceType =
    rawDmgDice in DICE_MAX_SIDES ? (rawDmgDice as DiceType) : 'd6';
  const maxDmg = DICE_MAX_SIDES[damageDice];

  const damageRoll =
    typeof obj.damageRoll === 'number' &&
    Number.isInteger(obj.damageRoll) &&
    obj.damageRoll >= 1 &&
    obj.damageRoll <= maxDmg
      ? obj.damageRoll
      : null;

  return {
    enemyId,
    targetPlayerId,
    attackRoll,
    damageRoll,
    damageDice: damageRoll !== null ? damageDice : null,
  };
}

function parseTurnPayload(raw: unknown): TurnRequestPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const body = raw as Record<string, unknown>;

  const roomId = typeof body.roomId === 'string' ? body.roomId.trim() : '';
  const playerId = typeof body.playerId === 'string' ? body.playerId.trim() : '';
  const actionText = typeof body.actionText === 'string' ? body.actionText.trim() : '';
  const resolvePartyQueue = Boolean(body.resolvePartyQueue);
  const monsterAttack = parseMonsterAttack(body.monsterAttack);

  if (!roomId || !playerId) return null;
  if (!resolvePartyQueue && !monsterAttack && !actionText) return null;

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

  const requestNewScene = Boolean(body.requestNewScene);
  const language = body.language === 'en' ? 'en' : 'pl';

  return {
    roomId,
    playerId,
    actionText,
    diceRoll,
    diceType: diceRoll !== null ? diceType : null,
    askOracleLikelihood,
    requestNewScene,
    language,
    resolvePartyQueue,
    monsterAttack,
  };
}

export async function POST(request: Request) {
  let lockedRoomId: string | null = null;
  let lockReleased = false;

  try {
    const payload = parseTurnPayload(await request.json());
    if (!payload) {
      return NextResponse.json(
        { error: 'Wymagane pola: roomId, playerId oraz akcja, kolejka rundy lub atak potwora.' },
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

    let players = store.listRoomPlayers(room.id);
    const recentMessages = store.listRecentMessages(room.id, 8);

    const actingPlayer = players.find((p) => p.id === payload.playerId);
    if (!actingPlayer) {
      return NextResponse.json({ error: 'Gracz nie należy do tego pokoju.' }, { status: 404 });
    }

    const actingCharacter = cartridge.characters.find((c) => c.id === actingPlayer.character_id);
    const actingCharacterName = actingCharacter?.name ?? actingPlayer.character_id;

    const isCombatActive = Boolean(
      room.world_state.combat?.active && (room.world_state.active_enemies?.length ?? 0) > 0
    );

    let turnMode: TurnMode = isCombatActive ? 'combat_player' : 'exploration_single';
    let batchActions: PendingPartyAction[] | undefined;
    let monsterAttackPrompt: string | null = null;
    let monsterAttackUiSummary: string | null = null;
    const engineHpDeltas: PlayerHpDelta[] = [];

    let playerSenderName = `${actingCharacterName} (${actingPlayer.player_name})`;
    let playerContent = payload.actionText;
    let oracleInputAction = payload.actionText;
    let oracleLikelihood = payload.askOracleLikelihood ?? null;
    let requestNewScene = Boolean(payload.requestNewScene);

    if (payload.monsterAttack) {
      const enemy = (room.world_state.active_enemies ?? []).find(
        (e) => e.id === payload.monsterAttack?.enemyId
      );
      const targetPlayer = players.find(
        (p) => p.id === payload.monsterAttack?.targetPlayerId
      );
      if (!enemy || !targetPlayer) {
        return NextResponse.json(
          { error: 'Wybrany wróg lub cel ataku nie jest już aktywny.' },
          { status: 400 }
        );
      }

      const targetCharacter =
        cartridge.characters.find((c) => c.id === targetPlayer.character_id) ?? null;

      const resolved = resolvePhysicalMonsterAttack({
        enemy,
        targetPlayer,
        targetCharacter,
        attackRoll: payload.monsterAttack.attackRoll,
        damageRoll: payload.monsterAttack.damageRoll,
        damageDice: payload.monsterAttack.damageDice,
        language: payload.language,
      });

      turnMode = 'combat_enemy';
      monsterAttackPrompt = resolved.summaryForPrompt;
      monsterAttackUiSummary = resolved.summaryForUi;
      playerSenderName = enemy.name;
      playerContent = resolved.summaryForUi;
      oracleInputAction = '';
      oracleLikelihood = null;
      requestNewScene = false;

      if (resolved.damage > 0) {
        engineHpDeltas.push({
          character_id: resolved.targetCharacterId,
          delta: -resolved.damage,
        });
      }
    } else if (payload.resolvePartyQueue && !isCombatActive) {
      const queued = [...(room.world_state.pending_actions ?? [])];
      if (payload.actionText) {
        const currentEntry: PendingPartyAction = {
          playerId: actingPlayer.id,
          characterId: actingPlayer.character_id,
          characterName: actingCharacterName,
          playerName: actingPlayer.player_name,
          actionText: payload.actionText,
          diceRoll: payload.diceRoll ?? null,
          diceType: payload.diceType ?? null,
          askOracleLikelihood: payload.askOracleLikelihood ?? null,
          requestNewScene: Boolean(payload.requestNewScene),
          submittedAt: new Date().toISOString(),
        };
        const withoutSelf = queued.filter((q) => q.playerId !== actingPlayer.id);
        withoutSelf.push(currentEntry);
        batchActions = withoutSelf;
      } else {
        batchActions = queued;
      }

      if (!batchActions || batchActions.length === 0) {
        return NextResponse.json(
          { error: 'Kolejka deklaracji drużyny jest pusta.' },
          { status: 400 }
        );
      }

      turnMode = 'exploration_batch';
      playerSenderName =
        payload.language === 'en' ? 'Party Round' : 'Runda Drużyny';
      playerContent = batchActions
        .map((a) => {
          const die = a.diceType ?? 'd20';
          const dieLabel = payload.language === 'en' ? die : die.replace(/^d/, 'k');
          const rollStr =
            typeof a.diceRoll === 'number' ? ` [${dieLabel}: ${a.diceRoll}]` : '';
          return `• ${a.characterName}: ${a.actionText}${rollStr}`;
        })
        .join('\n');

      oracleInputAction = batchActions.map((a) => a.actionText).join(' ');
      oracleLikelihood =
        batchActions.find((a) => a.askOracleLikelihood)?.askOracleLikelihood ?? null;
      requestNewScene = batchActions.some((a) => a.requestNewScene);
    } else {
      const activeDie = payload.diceType ?? 'd20';
      const dieLabel =
        payload.language === 'en' ? activeDie : activeDie.replace(/^d/, 'k');
      const rollPrefix =
        payload.language === 'en' ? `${dieLabel} roll` : `Rzut ${dieLabel}`;
      playerContent =
        typeof payload.diceRoll === 'number'
          ? `${payload.actionText} [${rollPrefix}: ${payload.diceRoll}]`
          : payload.actionText;
    }

    const oracleContext =
      turnMode === 'combat_enemy'
        ? {
            fate: null,
            sceneCheck: null,
            inspiration: null,
            summaryForPrompt:
              monsterAttackPrompt ?? 'Tura potwora w kolejce inicjatywy.',
          }
        : OracleEngine.evaluateTurn(
            {
              actionText: oracleInputAction,
              askOracleLikelihood: oracleLikelihood,
              requestNewScene,
            },
            room,
            cartridge
          );

    const gmTurn = await generateGmTurn({
      cartridge,
      room,
      players,
      recentMessages,
      actingPlayerName: actingPlayer.player_name,
      actingCharacterName,
      actionText: payload.actionText,
      diceRoll: payload.diceRoll,
      diceType: payload.diceType,
      oracleContext,
      language: payload.language,
      turnMode,
      batchActions,
      monsterAttackPrompt,
    });

    // Apply engine HP damage (monster attack) + GM HP deltas (healing / traps)
    const combinedHpDeltas: PlayerHpDelta[] = [
      ...engineHpDeltas,
      ...gmTurn.player_hp_deltas,
    ];
    if (combinedHpDeltas.length > 0) {
      players = store.applyPlayerHpDeltas(room.id, combinedHpDeltas);
    }

    const nextTurnNumber = room.turn_count + 1;
    const nextChaos = Math.max(1, Math.min(9, room.chaos_factor + gmTurn.chaos_delta));
    const canAdvanceAct =
      (room.act === 1 && nextTurnNumber >= 4) ||
      (room.act === 2 && nextTurnNumber >= 8);
    const nextAct = Math.max(
      1,
      Math.min(3, room.act + (gmTurn.advance_act && canAdvanceAct ? 1 : 0))
    );

    const allPlayersDown =
      players.length > 0 && players.every((p) => p.current_hp <= 0);
    const isAdventureComplete =
      (nextAct === 3 && gmTurn.is_adventure_complete) || allPlayersDown;
    const endingType = isAdventureComplete
      ? allPlayersDown
        ? 'DEFEAT'
        : gmTurn.ending_type ?? 'VICTORY'
      : null;

    // On a monster's turn, keep existing active_enemies if GM returned empty by mistake unless complete.
    const nextActiveEnemies = isAdventureComplete
      ? []
      : turnMode === 'combat_enemy' && gmTurn.active_enemies.length === 0
        ? (room.world_state.active_enemies ?? [])
        : gmTurn.active_enemies;

    const nextCombat = isAdventureComplete
      ? null
      : syncCombatState({
          previousCombat: room.world_state.combat,
          players,
          activeEnemies: nextActiveEnemies,
          cartridge,
          advanceTurn: isCombatActive,
        });

    const nextInventory = applyLootUpdates(
      room.world_state.player_inventory,
      gmTurn.loot_updates
    );

    const compressedState = await compressWorldState({
      previousState: room.world_state,
      tableSetup: gmTurn.table_setup,
      narration: gmTurn.narration,
      actionText: playerContent,
      cartridge,
      language: payload.language,
      activeEnemies: nextActiveEnemies,
    });

    const nextWorldState: WorldState = {
      ...compressedState,
      active_enemies: nextActiveEnemies,
      combat: nextCombat,
      pending_actions: [],
      player_inventory: nextInventory,
      is_adventure_complete: isAdventureComplete,
      ending_type: endingType,
    };

    const committed = store.commitTurn({
      roomId: room.id,
      nextTurnNumber,
      playerSenderName,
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
        suggested_actions: isAdventureComplete ? [] : gmTurn.suggested_actions,
        loot_updates: gmTurn.loot_updates,
        monster_attack_summary: monsterAttackUiSummary,
      },
      tableSetup: gmTurn.table_setup,
      requestedRoll: isAdventureComplete
        ? { target_player: null, skill: null, dc: null, dice: null }
        : gmTurn.requested_roll,
      nextChaos,
      nextAct,
      nextWorldState,
    });

    lockReleased = true;
    notifyRoomUpdate(room.id);

    return NextResponse.json({
      room: committed.room,
      players,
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
