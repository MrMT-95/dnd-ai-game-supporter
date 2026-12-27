import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  deleteCustomWorldCartridge,
  getWorldCartridge,
  listWorldCartridges,
  saveCustomWorldCartridge,
} from '../lib/worlds/registry.ts';
import {
  createDefaultWorldDraft,
  slugifyWorldId,
  validateWorldCartridge,
} from '../lib/worlds/validation.ts';

test('slugifyWorldId normalizes Polish diacritics and unsafe characters', () => {
  assert.equal(slugifyWorldId('Zamek Świtu 1920!'), 'zamek_switu_1920');
  assert.equal(slugifyWorldId('Żółć & Gęślą'), 'zolc_gesla');
  assert.equal(slugifyWorldId('!!!'), 'nowy_swiat');
});

test('validateWorldCartridge accepts default draft and rejects invalid references', () => {
  const draft = createDefaultWorldDraft();
  const valid = validateWorldCartridge(draft);
  assert.equal(valid.ok, true);

  const invalid = validateWorldCartridge({
    ...draft,
    world_id: '../evil',
    starting_scene: {
      ...draft.starting_scene,
      initial_tile: 'TILE_MISSING',
      initial_minis: ['MINI_MISSING'],
    },
  });

  assert.equal(invalid.ok, false);
  if (!invalid.ok) {
    assert.ok(invalid.errors.some((e) => e.includes('Identyfikator')));
    assert.ok(invalid.errors.some((e) => e.includes('TILE_MISSING')));
    assert.ok(invalid.errors.some((e) => e.includes('MINI_MISSING')));
  }
});

test('saveCustomWorldCartridge and deleteCustomWorldCartridge manage custom worlds and protect builtin', () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'worlds-test-'));

  try {
    const draft = createDefaultWorldDraft();

    // Built-in world cannot be overwritten or deleted.
    const builtinSave = saveCustomWorldCartridge(
      { ...draft, world_id: 'ashen_academy_1895' },
      { overwrite: true, worldsDir: tempDir }
    );
    assert.equal(builtinSave.status, 'builtin_protected');
    assert.equal(
      deleteCustomWorldCartridge('ashen_academy_1895', tempDir).status,
      'builtin_protected'
    );

    // Save a new custom world.
    const created = saveCustomWorldCartridge(draft, { worldsDir: tempDir });
    assert.equal(created.status, 'saved');

    // Duplicate save without overwrite is rejected.
    const duplicate = saveCustomWorldCartridge(draft, { worldsDir: tempDir });
    assert.equal(duplicate.status, 'exists');

    // Overwrite updates the file.
    const updated = saveCustomWorldCartridge(
      { ...draft, title: 'Zaktualizowana Przygoda' },
      { overwrite: true, worldsDir: tempDir }
    );
    assert.equal(updated.status, 'saved');

    const loaded = getWorldCartridge(draft.world_id, tempDir);
    assert.equal(loaded?.title, 'Zaktualizowana Przygoda');
    assert.equal(listWorldCartridges(tempDir).length, 1);

    // Delete removes the custom world.
    const deleted = deleteCustomWorldCartridge(draft.world_id, tempDir);
    assert.equal(deleted.status, 'deleted');
    assert.equal(listWorldCartridges(tempDir).length, 0);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
