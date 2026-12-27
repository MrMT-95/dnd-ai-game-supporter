import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { LocalGameStore } from '../lib/db/localStore.ts';
import type { WorldCartridge } from '../types/game.ts';

const cartridgePath = path.join(process.cwd(), 'data', 'worlds', 'ashen_academy_1895.json');
const cartridge = JSON.parse(fs.readFileSync(cartridgePath, 'utf-8')) as WorldCartridge;

test('LocalGameStore creates room, preserves HP on rejoin, locks/commits turns, and restores state on undo', () => {
  const store = new LocalGameStore(':memory:');
  try {
    const room = store.createRoom(cartridge);
    assert.equal(room.code.length, 6);
    assert.equal(room.turn_count, 0);
    assert.equal(room.chaos_factor, cartridge.initial_chaos_factor);
    assert.equal(store.listRoomMessages(room.id).length, 1);

    const char = cartridge.characters[0];
    const joined = store.joinPlayer({
      roomId: room.id,
      characterId: char.id,
      playerName: 'Mateusz',
      maxHp: char.max_hp,
    });
    assert.equal(joined.current_hp, char.max_hp);

    const damaged = store.updatePlayerHp(joined.id, 10);
    assert.equal(damaged?.current_hp, 10);

    // Rejoining the same character updates player_name without healing current_hp.
    const rejoined = store.joinPlayer({
      roomId: room.id,
      characterId: char.id,
      playerName: 'Mati',
      maxHp: char.max_hp,
    });
    assert.equal(rejoined.id, joined.id);
    assert.equal(rejoined.player_name, 'Mati');
    assert.equal(rejoined.current_hp, 10);

    // Atomic turn lock blocks a second concurrent turn.
    const lock1 = store.tryLockRoom(room.id);
    assert.equal(lock1.status, 'locked');
    const lock2 = store.tryLockRoom(room.id);
    assert.equal(lock2.status, 'busy');

    // Undo rejects while turn is processing unless unlockOnly is requested.
    assert.equal(store.undoLastTurn(room.id).status, 'ok'); // turn_count === 0 unlocks safely
    assert.equal(store.tryLockRoom(room.id).status, 'locked');

    const committed = store.commitTurn({
      roomId: room.id,
      nextTurnNumber: 1,
      playerSenderName: `${char.name} (Mati)`,
      playerContent: 'Wchodzimy na korytarz.',
      gmNarration: 'Korytarz spowija chłód.',
      oracleMeta: {
        fate: null,
        sceneCheck: null,
        inspiration: null,
        summaryForPrompt: 'Brak rzutu.',
        previous_room_state: {
          chaos_factor: room.chaos_factor,
          act: room.act,
          world_state: room.world_state,
          last_table_setup: room.last_table_setup,
        },
      },
      tableSetup: {
        tile_to_place: 'TILE_CORRIDOR',
        spawn_minis: ['PREFECT_1'],
        remove_minis: [],
        layout_hint: 'Postaw prefekta na końcu korytarza.',
      },
      requestedRoll: { target_player: char.name, skill: 'Skradanie', dc: 14 },
      nextChaos: 6,
      nextAct: 2,
      nextWorldState: {
        current_tile: 'TILE_CORRIDOR',
        active_minis: ['PLAYER_1', 'PLAYER_2', 'PLAYER_3', 'PREFECT_1'],
        active_threads: ['Kto podpalił pergamin?'],
        known_npcs: ['Prefekt'],
        summary: 'Drużyna wyszła na korytarz.',
      },
    });

    assert.equal(committed.room.turn_count, 1);
    assert.equal(committed.room.chaos_factor, 6);
    assert.equal(committed.room.act, 2);
    assert.equal(committed.room.is_processing, false);
    assert.equal(store.listRoomMessages(room.id).length, 3);
    assert.equal(store.hasRoomsForWorld(cartridge.world_id), true);
    assert.equal(store.hasRoomsForWorld('unused_world'), false);

    // Recent messages preserve PLAYER before GM within the same turn.
    const recent = store.listRecentMessages(room.id, 8);
    assert.equal(recent[1]?.sender_type, 'PLAYER');
    assert.equal(recent[2]?.sender_type, 'GM');

    // Undo restores previous world_state, chaos_factor, act, and deletes turn 1 messages.
    const undone = store.undoLastTurn(room.id);
    assert.equal(undone.status, 'ok');
    if (undone.status === 'ok') {
      assert.equal(undone.room.turn_count, 0);
      assert.equal(undone.room.chaos_factor, room.chaos_factor);
      assert.equal(undone.room.act, 1);
      assert.equal(undone.room.world_state.current_tile, room.world_state.current_tile);
    }
    assert.equal(store.listRoomMessages(room.id).length, 1);
  } finally {
    store.close();
  }
});
