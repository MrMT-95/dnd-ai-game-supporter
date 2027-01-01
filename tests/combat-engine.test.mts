import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  applyLootUpdates,
  resolvePhysicalMonsterAttack,
  syncCombatState,
} from '../lib/combat/CombatEngine.ts';
import type { ActiveEnemy, PlayerRow, WorldCartridge } from '../types/game.ts';

const cartridgePath = path.join(
  process.cwd(),
  'data',
  'worlds',
  'ashen_academy_1895.json'
);
const cartridge = JSON.parse(fs.readFileSync(cartridgePath, 'utf-8')) as WorldCartridge;

const samplePlayers: PlayerRow[] = [
  {
    id: 'p1',
    room_id: 'r1',
    character_id: 'CHAR_JULIAN',
    player_name: 'Mati',
    current_hp: 12,
    max_hp: 12,
    updated_at: '2027-01-01T00:00:00Z',
  },
  {
    id: 'p2',
    room_id: 'r1',
    character_id: 'CHAR_CLARA',
    player_name: 'Kasia',
    current_hp: 16,
    max_hp: 16,
    updated_at: '2027-01-01T00:00:00Z',
  },
];

const sampleEnemy: ActiveEnemy = {
  id: 'ARMOR_STATUE',
  name: 'Ożywiona Zbroja',
  current_hp: 18,
  max_hp: 18,
  ac: 14,
};

test('syncCombatState builds sorted initiative, advances turns/rounds, and clears when enemies defeated', () => {
  const rolls = [0.2, 0.8, 0.5]; // p1=5, p2=17, enemy=11
  let idx = 0;
  const rng = () => rolls[idx++ % rolls.length];

  const started = syncCombatState({
    previousCombat: null,
    players: samplePlayers,
    activeEnemies: [sampleEnemy],
    cartridge,
    advanceTurn: false,
    rng,
  });

  assert.ok(started);
  assert.equal(started.round, 1);
  assert.equal(started.active_index, 0);
  assert.deepEqual(
    started.order.map((e) => e.id),
    ['p2', 'ARMOR_STATUE', 'p1']
  );

  // Advance from p2 -> ARMOR_STATUE
  const turn2 = syncCombatState({
    previousCombat: started,
    players: samplePlayers,
    activeEnemies: [sampleEnemy],
    cartridge,
    advanceTurn: true,
    rng,
  });
  assert.equal(turn2?.active_index, 1);
  assert.equal(turn2?.order[turn2.active_index].kind, 'enemy');

  // Advance twice more wraps to round 2, index 0
  const turn3 = syncCombatState({
    previousCombat: turn2,
    players: samplePlayers,
    activeEnemies: [sampleEnemy],
    cartridge,
    advanceTurn: true,
    rng,
  });
  const round2 = syncCombatState({
    previousCombat: turn3,
    players: samplePlayers,
    activeEnemies: [sampleEnemy],
    cartridge,
    advanceTurn: true,
    rng,
  });
  assert.equal(round2?.round, 2);
  assert.equal(round2?.active_index, 0);

  // Combat ends when no active enemies remain
  const ended = syncCombatState({
    previousCombat: round2,
    players: samplePlayers,
    activeEnemies: [],
    cartridge,
    advanceTurn: true,
    rng,
  });
  assert.equal(ended, null);
});

test('resolvePhysicalMonsterAttack handles HIT, MISS, CRIT, and FUMBLE accurately', () => {
  const julian = cartridge.characters[0]; // AC 12

  const hit = resolvePhysicalMonsterAttack({
    enemy: sampleEnemy,
    targetPlayer: samplePlayers[0],
    targetCharacter: julian,
    attackRoll: 11, // 11 + 2 = 13 >= 12
    damageRoll: 5,
    damageDice: 'd6',
  });
  assert.equal(hit.outcome, 'HIT');
  assert.equal(hit.damage, 5);

  const miss = resolvePhysicalMonsterAttack({
    enemy: sampleEnemy,
    targetPlayer: samplePlayers[0],
    targetCharacter: julian,
    attackRoll: 8, // 8 + 2 = 10 < 12
    damageRoll: 5,
  });
  assert.equal(miss.outcome, 'MISS');
  assert.equal(miss.damage, 0);

  const crit = resolvePhysicalMonsterAttack({
    enemy: sampleEnemy,
    targetPlayer: samplePlayers[0],
    targetCharacter: julian,
    attackRoll: 20,
    damageRoll: 4,
    damageDice: 'd6',
  });
  assert.equal(crit.outcome, 'CRIT');
  assert.equal(crit.damage, 8);

  const fumble = resolvePhysicalMonsterAttack({
    enemy: sampleEnemy,
    targetPlayer: samplePlayers[0],
    targetCharacter: julian,
    attackRoll: 1,
    damageRoll: 6,
  });
  assert.equal(fumble.outcome, 'FUMBLE');
  assert.equal(fumble.damage, 0);
});

test('applyLootUpdates adds new items without duplicates and removes consumed items', () => {
  const initial = { CHAR_JULIAN: ['Eliksir Wigoru'] };
  const next = applyLootUpdates(initial, [
    {
      character_id: 'CHAR_JULIAN',
      add: ['Zwój Protego', 'zwój protego'],
      remove: ['Eliksir Wigoru'],
    },
    {
      character_id: 'CHAR_CLARA',
      add: ['Klucz do Biblioteki'],
      remove: [],
    },
  ]);

  assert.deepEqual(next.CHAR_JULIAN, ['Zwój Protego']);
  assert.deepEqual(next.CHAR_CLARA, ['Klucz do Biblioteki']);
});
