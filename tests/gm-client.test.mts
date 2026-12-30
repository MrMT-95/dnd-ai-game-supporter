import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  isQuotaExhaustedError,
  isRetryableAiError,
  parseFallbackModels,
  sanitizeTurnResponse,
} from '../lib/ai/gmClient.ts';
import type { WorldCartridge } from '../types/game.ts';

const cartridgePath = path.join(process.cwd(), 'data', 'worlds', 'ashen_academy_1895.json');
const cartridge = JSON.parse(fs.readFileSync(cartridgePath, 'utf-8')) as WorldCartridge;

test('sanitizeTurnResponse strips unknown tile/mini IDs and clamps numeric fields', () => {
  const result = sanitizeTurnResponse(
    {
      narration: '   ',
      table_setup: {
        tile_to_place: 'TILE_HALLUCINATED',
        spawn_minis: ['PREFECT_1', 'FAKE_DRAGON', 'PREFECT_1'],
        remove_minis: ['NON_EXISTENT', 'GHOST_TRICKSTER'],
        layout_hint: '  Ustaw prefekta przy drzwiach.  ',
      },
      requested_roll: {
        target_player: '  Beatrice Rosier ',
        skill: ' Skradanie ',
        dc: 99,
        dice: 'd8',
      },
      chaos_delta: 5 as unknown as 1,
      advance_act: true,
      suggested_actions: [
        '  Zbadaj runę na drzwiach  ',
        '',
        'Zbadaj runę na drzwiach',
        'Rzuć Lumos na korytarz',
        'Schowaj się za filarem',
        'Czwarta nadmiarowa opcja',
      ],
      active_enemies: [
        { id: 'ARMOR_STATUE', name: 'Ożywiona Zbroja', current_hp: 16, max_hp: 20, ac: 14 },
        { id: 'FAKE_DRAGON', name: 'Smok', current_hp: 50, max_hp: 50, ac: 18 },
        { id: 'SPIDER_MATRIARCH', name: 'Pajęczyca', current_hp: 0, max_hp: 36, ac: 15 },
      ],
    },
    cartridge
  );

  assert.ok(result.narration.length > 0);
  assert.equal(result.table_setup.tile_to_place, null);
  assert.deepEqual(result.table_setup.spawn_minis, ['PREFECT_1']);
  assert.deepEqual(result.table_setup.remove_minis, ['GHOST_TRICKSTER']);
  assert.equal(result.table_setup.layout_hint, 'Ustaw prefekta przy drzwiach.');
  assert.equal(result.requested_roll.target_player, 'Beatrice Rosier');
  assert.equal(result.requested_roll.skill, 'Skradanie');
  assert.equal(result.requested_roll.dc, 25);
  assert.equal(result.requested_roll.dice, 'd8');
  assert.equal(result.chaos_delta, 1);
  assert.equal(result.advance_act, true);
  assert.deepEqual(result.suggested_actions, [
    'Zbadaj runę na drzwiach',
    'Rzuć Lumos na korytarz',
    'Schowaj się za filarem',
  ]);
  assert.deepEqual(result.active_enemies, [
    { id: 'ARMOR_STATUE', name: 'Ożywiona Zbroja', current_hp: 16, max_hp: 20, ac: 14 },
  ]);
});

test('isRetryableAiError recognizes 503 high demand and ignores auth/400 errors', () => {
  assert.equal(
    isRetryableAiError(new Error('503 UNAVAILABLE: This model is experiencing high demand')),
    true
  );
  assert.equal(isRetryableAiError({ status: 429, message: 'Too Many Requests' }), true);
  assert.equal(isRetryableAiError(new Error('400 INVALID_ARGUMENT: bad schema')), false);
  assert.equal(isRetryableAiError({ status: 401, message: 'Unauthorized' }), false);
  assert.equal(
    isQuotaExhaustedError(new Error('429 RESOURCE_EXHAUSTED: You exceeded your current quota')),
    true
  );
  assert.equal(isQuotaExhaustedError(new Error('503 UNAVAILABLE')), false);
});

test('parseFallbackModels splits comma-separated list and removes primary/duplicates', () => {
  assert.deepEqual(
    parseFallbackModels(
      'gemini-4-hydrogen, gemini-3.6-flash, gemini-helium, gemini-3.6-flash, gemini-3.5-flash-lite',
      'gemini-4-hydrogen'
    ),
    ['gemini-3.6-flash', 'gemini-helium', 'gemini-3.5-flash-lite']
  );
});
