import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { OracleEngine } from '../lib/oracle/OracleEngine.ts';
import type { WorldCartridge } from '../types/game.ts';

const cartridgePath = path.join(process.cwd(), 'data', 'worlds', 'ashen_academy_1895.json');
const cartridge = JSON.parse(fs.readFileSync(cartridgePath, 'utf-8')) as WorldCartridge;

function seqRng(values: number[]): () => number {
  let index = 0;
  return () => {
    const value = values[Math.min(index, values.length - 1)];
    index += 1;
    return value;
  };
}

test('askFate computes thresholds, exceptional outcomes, and double-digits rule', () => {
  // Chaos 5, even -> threshold 50. roll = 5 (0.04 -> floor(4)+1 = 5) -> EXCEPTIONAL_YES
  const excYes = OracleEngine.askFate('even', 5, () => 0.04);
  assert.equal(excYes.threshold, 50);
  assert.equal(excYes.roll, 5);
  assert.equal(excYes.outcome, 'EXCEPTIONAL_YES');
  assert.equal(excYes.randomEventTriggered, false);

  // Chaos 5, even -> roll = 33 (0.32 -> 33): YES + double digits (3 <= 5) -> randomEventTriggered = true
  const doubleYes = OracleEngine.askFate('even', 5, () => 0.32);
  assert.equal(doubleYes.roll, 33);
  assert.equal(doubleYes.outcome, 'YES');
  assert.equal(doubleYes.randomEventTriggered, true);

  // Chaos 5, even -> roll = 66 (0.65 -> 66): NO, digit 6 > chaos 5 -> randomEventTriggered = false
  const noHighDouble = OracleEngine.askFate('even', 5, () => 0.65);
  assert.equal(noHighDouble.roll, 66);
  assert.equal(noHighDouble.outcome, 'NO');
  assert.equal(noHighDouble.randomEventTriggered, false);

  // Chaos 5, even -> roll = 95 (0.94 -> 95): EXCEPTIONAL_NO
  const excNo = OracleEngine.askFate('even', 5, () => 0.94);
  assert.equal(excNo.roll, 95);
  assert.equal(excNo.outcome, 'EXCEPTIONAL_NO');

  // Higher likelihood increases threshold
  const unlikely = OracleEngine.askFate('unlikely', 5, () => 0.4);
  const likely = OracleEngine.askFate('likely', 5, () => 0.4);
  assert.ok(unlikely.threshold < likely.threshold);
});

test('checkScene returns NORMAL, ALTERED, and INTERRUPT deterministically', () => {
  // Chaos 5: roll 6 -> NORMAL
  const normal = OracleEngine.checkScene(5, () => 0.55);
  assert.equal(normal.roll, 6);
  assert.equal(normal.outcome, 'NORMAL');

  // Chaos 5: roll 3 (<=5, odd) -> ALTERED
  const altered = OracleEngine.checkScene(5, () => 0.25);
  assert.equal(altered.roll, 3);
  assert.equal(altered.outcome, 'ALTERED');

  // Chaos 5: roll 4 (<=5, even) -> INTERRUPT
  const interrupt = OracleEngine.checkScene(5, () => 0.35);
  assert.equal(interrupt.roll, 4);
  assert.equal(interrupt.outcome, 'INTERRUPT');
});

test('rollInspiration selects entries from cartridge oracle tables', () => {
  const withoutFocus = OracleEngine.rollInspiration(cartridge, false, seqRng([0, 0.5]));
  assert.equal(withoutFocus.action, cartridge.oracle_tables.actions[0]);
  assert.ok(cartridge.oracle_tables.themes.includes(withoutFocus.theme));
  assert.equal(withoutFocus.randomEventFocus, null);

  const withFocus = OracleEngine.rollInspiration(cartridge, true, seqRng([0.1, 0.2, 0.3]));
  assert.ok(cartridge.oracle_tables.actions.includes(withFocus.action));
  assert.ok(cartridge.oracle_tables.themes.includes(withFocus.theme));
  assert.ok(
    withFocus.randomEventFocus !== null &&
      cartridge.oracle_tables.random_event_focus.includes(withFocus.randomEventFocus)
  );
});

test('evaluateTurn combines fate, scene check, inspiration, and prompt summary', () => {
  // Fate roll 22 (double digits <= 5 -> random event), scene check roll 4 (INTERRUPT), then inspiration picks
  const context = OracleEngine.evaluateTurn(
    {
      actionText: 'Przechodzimy na Dziedziniec Zegarowy, czy prefekt tam jest?',
      askOracleLikelihood: 'even',
      requestNewScene: true,
    },
    { chaos_factor: 5 },
    cartridge,
    seqRng([0.21, 0.35, 0.0, 0.0, 0.0])
  );

  assert.ok(context.fate);
  assert.equal(context.fate.roll, 22);
  assert.equal(context.fate.randomEventTriggered, true);
  assert.ok(context.sceneCheck);
  assert.equal(context.sceneCheck.outcome, 'INTERRUPT');
  assert.ok(context.inspiration);
  assert.ok(context.inspiration.randomEventFocus);
  assert.match(context.summaryForPrompt, /Wyrocznia Losu/);
  assert.match(context.summaryForPrompt, /Test Sceny/);
  assert.match(context.summaryForPrompt, /Inspiracja Wyroczni/);
});

test('evaluateTurn skips oracle rolls when neither fate nor scene transition is requested', () => {
  const context = OracleEngine.evaluateTurn(
    {
      actionText: 'Oglądam dokładnie nadpalony pergamin na stole.',
      askOracleLikelihood: null,
      requestNewScene: false,
    },
    { chaos_factor: 5 },
    cartridge,
    () => 0.5
  );

  assert.equal(context.fate, null);
  assert.equal(context.sceneCheck, null);
  assert.equal(context.inspiration, null);
  assert.match(context.summaryForPrompt, /Brak rzutu Wyroczni/);
});

test('evaluateTurn detects Polish scene-transition phrases without requestNewScene flag', () => {
  const fromConjugatedVerb = OracleEngine.evaluateTurn(
    {
      actionText: 'Przechodzimy cicho na dziedziniec zamkowy.',
      askOracleLikelihood: null,
      requestNewScene: false,
    },
    { chaos_factor: 5 },
    cartridge,
    seqRng([0.85])
  );
  assert.ok(fromConjugatedVerb.sceneCheck);
  assert.equal(fromConjugatedVerb.sceneCheck.outcome, 'NORMAL');

  const fromDiacriticPhrase = OracleEngine.evaluateTurn(
    {
      actionText: 'Udajemy się do biblioteki przed ciszą nocną.',
      askOracleLikelihood: null,
      requestNewScene: false,
    },
    { chaos_factor: 5 },
    cartridge,
    seqRng([0.25, 0.1, 0.2])
  );
  assert.ok(fromDiacriticPhrase.sceneCheck);
  assert.equal(fromDiacriticPhrase.sceneCheck.outcome, 'ALTERED');
});
