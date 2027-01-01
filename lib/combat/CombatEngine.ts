import type {
  ActiveEnemy,
  CartridgeCharacter,
  CombatState,
  DiceType,
  GameLanguage,
  InitiativeEntry,
  LootUpdate,
  PlayerRow,
  WorldCartridge,
} from '../../types/game.ts';

export type Rng = () => number;

function rollD20(rng: Rng): number {
  const sample = rng();
  const clamped = Number.isFinite(sample)
    ? Math.min(0.999999999, Math.max(0, sample))
    : 0;
  return Math.floor(clamped * 20) + 1;
}

export function syncCombatState(params: {
  previousCombat: CombatState | null | undefined;
  players: PlayerRow[];
  activeEnemies: ActiveEnemy[];
  cartridge: WorldCartridge;
  advanceTurn: boolean;
  rng?: Rng;
}): CombatState | null {
  const {
    previousCombat,
    players,
    activeEnemies,
    cartridge,
    advanceTurn,
    rng = Math.random,
  } = params;

  if (activeEnemies.length === 0) {
    return null;
  }

  const alivePlayers = players.filter((p) => p.current_hp > 0);
  const combatantsToInclude = alivePlayers.length > 0 ? alivePlayers : players;

  const existingByKey = new Map<string, InitiativeEntry>();
  if (previousCombat?.active) {
    for (const entry of previousCombat.order) {
      existingByKey.set(`${entry.kind}:${entry.id}`, entry);
    }
  }

  const previousCurrentKey =
    previousCombat?.active && previousCombat.order[previousCombat.active_index]
      ? `${previousCombat.order[previousCombat.active_index].kind}:${previousCombat.order[previousCombat.active_index].id}`
      : null;

  const nextOrder: InitiativeEntry[] = [];

  for (const player of combatantsToInclude) {
    const char = cartridge.characters.find((c) => c.id === player.character_id);
    const name = char?.name ?? player.player_name;
    const key = `player:${player.id}`;
    const prev = existingByKey.get(key);
    nextOrder.push({
      id: player.id,
      kind: 'player',
      name,
      initiative: prev ? prev.initiative : rollD20(rng),
    });
  }

  for (const enemy of activeEnemies) {
    const key = `enemy:${enemy.id}`;
    const prev = existingByKey.get(key);
    nextOrder.push({
      id: enemy.id,
      kind: 'enemy',
      name: enemy.name,
      initiative: prev ? prev.initiative : rollD20(rng),
    });
  }

  nextOrder.sort((a, b) => {
    if (b.initiative !== a.initiative) return b.initiative - a.initiative;
    if (a.kind !== b.kind) return a.kind === 'player' ? -1 : 1;
    return a.name.localeCompare(b.name, 'pl');
  });

  if (nextOrder.length === 0) {
    return null;
  }

  // Brand-new combat starts at round 1, index 0.
  if (!previousCombat?.active) {
    return {
      active: true,
      round: 1,
      active_index: 0,
      order: nextOrder,
    };
  }

  let round = previousCombat.round;
  let nextIndex = previousCombat.active_index;

  if (previousCurrentKey) {
    const currentIdx = nextOrder.findIndex(
      (entry) => `${entry.kind}:${entry.id}` === previousCurrentKey
    );
    if (currentIdx >= 0) {
      nextIndex = currentIdx;
    } else if (nextIndex >= nextOrder.length) {
      nextIndex = 0;
    }
  }

  if (advanceTurn) {
    nextIndex += 1;
    if (nextIndex >= nextOrder.length) {
      nextIndex = 0;
      round += 1;
    }
  } else if (nextIndex >= nextOrder.length) {
    nextIndex = 0;
  }

  return {
    active: true,
    round,
    active_index: nextIndex,
    order: nextOrder,
  };
}

export type MonsterAttackOutcome = 'CRIT' | 'HIT' | 'MISS' | 'FUMBLE';

export interface ResolvedMonsterAttack {
  outcome: MonsterAttackOutcome;
  attackRoll: number;
  attackBonus: number;
  attackTotal: number;
  targetAc: number;
  damage: number;
  enemyName: string;
  targetCharacterId: string;
  targetCharacterName: string;
  summaryForPrompt: string;
  summaryForUi: string;
}

export function resolvePhysicalMonsterAttack(params: {
  enemy: ActiveEnemy;
  targetPlayer: PlayerRow;
  targetCharacter: CartridgeCharacter | null;
  attackRoll: number;
  damageRoll?: number | null;
  damageDice?: DiceType | null;
  language?: GameLanguage;
}): ResolvedMonsterAttack {
  const {
    enemy,
    targetPlayer,
    targetCharacter,
    attackRoll,
    damageRoll,
    damageDice,
    language = 'pl',
  } = params;

  const clampedAttack = Math.max(1, Math.min(20, Math.round(attackRoll)));
  const isBoss = enemy.max_hp >= 28;
  const attackBonus = isBoss ? 3 : 2;
  const attackTotal = clampedAttack + attackBonus;
  const targetAc = targetCharacter?.ac ?? 12;
  const targetCharacterName = targetCharacter?.name ?? targetPlayer.player_name;

  let outcome: MonsterAttackOutcome;
  if (clampedAttack === 20) {
    outcome = 'CRIT';
  } else if (clampedAttack === 1) {
    outcome = 'FUMBLE';
  } else if (attackTotal >= targetAc) {
    outcome = 'HIT';
  } else {
    outcome = 'MISS';
  }

  const baseDamage =
    typeof damageRoll === 'number' && Number.isFinite(damageRoll) && damageRoll >= 1
      ? Math.round(damageRoll)
      : isBoss
        ? 5
        : 3;

  const damage =
    outcome === 'CRIT'
      ? baseDamage * 2
      : outcome === 'HIT'
        ? baseDamage
        : 0;

  const dmgDieNote =
    damageRoll && damageDice ? ` (${damageDice.replace(/^d/, 'k')}=${damageRoll})` : '';

  const summaryForPrompt =
    outcome === 'CRIT'
      ? `ATAK POTWORA (PRAWDA ABSOLUTNA): ${enemy.name} wykonuje KRYTYCZNE TRAFIENIE w ${targetCharacterName}! Fizyczny rzut graczy: k20=20 (KP celu: ${targetAc}). Zadaje dokładnie ${damage} PW obrażeń${dmgDieNote}.`
      : outcome === 'HIT'
        ? `ATAK POTWORA (PRAWDA ABSOLUTNA): ${enemy.name} TRAFIA ${targetCharacterName}! Fizyczny rzut graczy: k20=${clampedAttack} + ${attackBonus} = ${attackTotal} vs KP ${targetAc}. Zadaje dokładnie ${damage} PW obrażeń${dmgDieNote}.`
        : outcome === 'FUMBLE'
          ? `ATAK POTWORA (PRAWDA ABSOLUTNA): ${enemy.name} pudłuje z pechem (k20=1) atakując ${targetCharacterName} (0 obrażeń, wróg traci równowagę).`
          : `ATAK POTWORA (PRAWDA ABSOLUTNA): ${enemy.name} PUDŁUJE atakując ${targetCharacterName}! Fizyczny rzut graczy: k20=${clampedAttack} + ${attackBonus} = ${attackTotal} vs KP ${targetAc} (0 obrażeń).`;

  const summaryForUi =
    language === 'en'
      ? outcome === 'CRIT'
        ? `${enemy.name} CRITICALLY hits ${targetCharacterName} (d20: 20) for ${damage} HP!`
        : outcome === 'HIT'
          ? `${enemy.name} hits ${targetCharacterName} (d20: ${clampedAttack}+${attackBonus}=${attackTotal} vs AC ${targetAc}) for ${damage} HP!`
          : `${enemy.name} misses ${targetCharacterName} (d20: ${clampedAttack}+${attackBonus}=${attackTotal} vs AC ${targetAc}).`
      : outcome === 'CRIT'
        ? `${enemy.name} KRYTYCZNIE trafia ${targetCharacterName} (k20: 20) za ${damage} PW!`
        : outcome === 'HIT'
          ? `${enemy.name} trafia ${targetCharacterName} (k20: ${clampedAttack}+${attackBonus}=${attackTotal} vs KP ${targetAc}) za ${damage} PW!`
          : `${enemy.name} pudłuje w ${targetCharacterName} (k20: ${clampedAttack}+${attackBonus}=${attackTotal} vs KP ${targetAc}).`;

  return {
    outcome,
    attackRoll: clampedAttack,
    attackBonus,
    attackTotal,
    targetAc,
    damage,
    enemyName: enemy.name,
    targetCharacterId: targetPlayer.character_id,
    targetCharacterName,
    summaryForPrompt,
    summaryForUi,
  };
}

export function applyLootUpdates(
  previousInventory: Record<string, string[]> | undefined,
  updates: LootUpdate[]
): Record<string, string[]> {
  const next: Record<string, string[]> = {};
  if (previousInventory) {
    for (const [charId, items] of Object.entries(previousInventory)) {
      if (Array.isArray(items)) {
        next[charId] = [...items];
      }
    }
  }

  for (const update of updates) {
    const current = next[update.character_id] ?? [];
    const removeLower = new Set(update.remove.map((x) => x.trim().toLowerCase()));
    const kept = current.filter(
      (item) => !removeLower.has(item.trim().toLowerCase())
    );
    const seen = new Set(kept.map((item) => item.trim().toLowerCase()));
    for (const added of update.add) {
      const cleaned = added.trim();
      if (cleaned && !seen.has(cleaned.toLowerCase())) {
        seen.add(cleaned.toLowerCase());
        kept.push(cleaned);
      }
    }
    next[update.character_id] = kept.slice(0, 12);
  }

  return next;
}
