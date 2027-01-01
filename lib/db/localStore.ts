import { randomInt, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  MessageRow,
  OracleContext,
  PendingPartyAction,
  PlayerHpDelta,
  PlayerRow,
  RequestedRoll,
  RoomRow,
  RoomStateSnapshot,
  SenderType,
  TableSetup,
  WorldCartridge,
  WorldState,
} from '../../types/game.ts';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const SCHEMA_SQL = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 5000;

  CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    world_id TEXT NOT NULL,
    chaos_factor INTEGER NOT NULL DEFAULT 5 CHECK (chaos_factor BETWEEN 1 AND 9),
    act INTEGER NOT NULL DEFAULT 1 CHECK (act BETWEEN 1 AND 3),
    turn_count INTEGER NOT NULL DEFAULT 0 CHECK (turn_count >= 0),
    is_processing INTEGER NOT NULL DEFAULT 0 CHECK (is_processing IN (0, 1)),
    world_state TEXT NOT NULL,
    last_table_setup TEXT,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS players (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    character_id TEXT NOT NULL,
    player_name TEXT NOT NULL,
    current_hp INTEGER NOT NULL CHECK (current_hp >= 0),
    max_hp INTEGER NOT NULL CHECK (max_hp > 0),
    updated_at TEXT NOT NULL,
    UNIQUE (room_id, character_id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    room_id TEXT NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
    turn_number INTEGER NOT NULL DEFAULT 0 CHECK (turn_number >= 0),
    sender_type TEXT NOT NULL CHECK (sender_type IN ('PLAYER', 'GM', 'SYSTEM')),
    sender_name TEXT NOT NULL,
    content TEXT NOT NULL,
    oracle_meta TEXT,
    table_setup TEXT,
    requested_roll TEXT,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_rooms_code ON rooms (code);
  CREATE INDEX IF NOT EXISTS idx_players_room_id ON players (room_id);
  CREATE INDEX IF NOT EXISTS idx_messages_room_turn ON messages (room_id, turn_number DESC, created_at DESC);
`;

interface RawRoomRow {
  id: string;
  code: string;
  world_id: string;
  chaos_factor: number;
  act: number;
  turn_count: number;
  is_processing: number;
  world_state: string;
  last_table_setup: string | null;
  created_at: string;
}

interface RawMessageRow {
  id: string;
  room_id: string;
  turn_number: number;
  sender_type: SenderType;
  sender_name: string;
  content: string;
  oracle_meta: string | null;
  table_setup: string | null;
  requested_roll: string | null;
  created_at: string;
}

function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

function parseJson<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function hydrateRoom(row: RawRoomRow): RoomRow {
  return {
    id: row.id,
    code: row.code,
    world_id: row.world_id,
    chaos_factor: row.chaos_factor,
    act: row.act,
    turn_count: row.turn_count,
    is_processing: row.is_processing === 1,
    world_state: parseJson<WorldState>(row.world_state, {
      current_tile: null,
      active_minis: [],
      active_threads: [],
      known_npcs: [],
      summary: '',
    }),
    last_table_setup: parseJson<TableSetup | null>(row.last_table_setup, null),
    created_at: row.created_at,
  };
}

function hydrateMessage(row: RawMessageRow): MessageRow {
  return {
    id: row.id,
    room_id: row.room_id,
    turn_number: row.turn_number,
    sender_type: row.sender_type,
    sender_name: row.sender_name,
    content: row.content,
    oracle_meta: parseJson<OracleContext | null>(row.oracle_meta, null),
    table_setup: parseJson<TableSetup | null>(row.table_setup, null),
    requested_roll: parseJson<RequestedRoll | null>(row.requested_roll, null),
    created_at: row.created_at,
  };
}

export class LocalGameStore {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    if (dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec(SCHEMA_SQL);
  }

  close(): void {
    this.db.close();
  }

  private runInTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure if transaction already aborted.
      }
      throw error;
    }
  }

  getRoomByCode(rawCode: string): RoomRow | null {
    const code = rawCode.trim().toUpperCase();
    const row = this.db
      .prepare('SELECT * FROM rooms WHERE code = ?')
      .get(code) as RawRoomRow | undefined;
    return row ? hydrateRoom(row) : null;
  }

  getRoomById(roomId: string): RoomRow | null {
    const row = this.db
      .prepare('SELECT * FROM rooms WHERE id = ?')
      .get(roomId) as RawRoomRow | undefined;
    return row ? hydrateRoom(row) : null;
  }

  hasRoomsForWorld(worldId: string): boolean {
    const row = this.db
      .prepare('SELECT 1 FROM rooms WHERE world_id = ? LIMIT 1')
      .get(worldId);
    return Boolean(row);
  }

  listRoomPlayers(roomId: string): PlayerRow[] {
    return this.db
      .prepare('SELECT * FROM players WHERE room_id = ? ORDER BY updated_at ASC')
      .all(roomId) as unknown as PlayerRow[];
  }

  listRoomMessages(roomId: string): MessageRow[] {
    const rows = this.db
      .prepare('SELECT * FROM messages WHERE room_id = ? ORDER BY turn_number ASC, created_at ASC')
      .all(roomId) as unknown as RawMessageRow[];
    return rows.map(hydrateMessage);
  }

  listRecentMessages(roomId: string, limit = 8): MessageRow[] {
    const rows = this.db
      .prepare(
        'SELECT * FROM messages WHERE room_id = ? ORDER BY turn_number DESC, rowid DESC LIMIT ?'
      )
      .all(roomId, limit) as unknown as RawMessageRow[];
    return rows.map(hydrateMessage).reverse();
  }

  createRoom(cartridge: WorldCartridge): RoomRow {
    const initialWorldState: WorldState = {
      current_tile: cartridge.starting_scene.initial_tile,
      active_minis: [...cartridge.starting_scene.initial_minis],
      active_threads: [...cartridge.starting_scene.initial_threads],
      known_npcs: [],
      summary: '',
    };

    const initialTableSetup: TableSetup = {
      tile_to_place: cartridge.starting_scene.initial_tile,
      spawn_minis: [...cartridge.starting_scene.initial_minis],
      remove_minis: [],
      layout_hint: 'Ustaw startowy kafelek oraz figurki bohaterów na planszy.',
    };

    const now = new Date().toISOString();

    return this.runInTransaction(() => {
      let roomId = '';
      let code = '';

      for (let attempt = 0; attempt < 8; attempt += 1) {
        roomId = randomUUID();
        code = generateRoomCode();
        try {
          this.db
            .prepare(
              `INSERT INTO rooms (
                id, code, world_id, chaos_factor, act, turn_count, is_processing,
                world_state, last_table_setup, created_at
              ) VALUES (?, ?, ?, ?, 1, 0, 0, ?, ?, ?)`
            )
            .run(
              roomId,
              code,
              cartridge.world_id,
              cartridge.initial_chaos_factor,
              JSON.stringify(initialWorldState),
              JSON.stringify(initialTableSetup),
              now
            );
          break;
        } catch (err) {
          const message = err instanceof Error ? err.message : '';
          if (!message.includes('UNIQUE') || attempt === 7) {
            throw err;
          }
        }
      }

      this.db
        .prepare(
          `INSERT INTO messages (
            id, room_id, turn_number, sender_type, sender_name, content,
            oracle_meta, table_setup, requested_roll, created_at
          ) VALUES (?, ?, 0, 'GM', 'Mistrz Gry', ?, NULL, ?, NULL, ?)`
        )
        .run(
          randomUUID(),
          roomId,
          cartridge.starting_scene.narration,
          JSON.stringify(initialTableSetup),
          now
        );

      return this.getRoomById(roomId)!;
    });
  }

  joinPlayer(params: {
    roomId: string;
    characterId: string;
    playerName: string;
    maxHp: number;
  }): PlayerRow {
    const { roomId, characterId, playerName, maxHp } = params;
    const now = new Date().toISOString();

    return this.runInTransaction(() => {
      const existing = this.db
        .prepare('SELECT * FROM players WHERE room_id = ? AND character_id = ?')
        .get(roomId, characterId) as PlayerRow | undefined;

      if (existing) {
        this.db
          .prepare('UPDATE players SET player_name = ?, updated_at = ? WHERE id = ?')
          .run(playerName, now, existing.id);
        return this.db
          .prepare('SELECT * FROM players WHERE id = ?')
          .get(existing.id) as unknown as PlayerRow;
      }

      const id = randomUUID();
      this.db
        .prepare(
          `INSERT INTO players (id, room_id, character_id, player_name, current_hp, max_hp, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(id, roomId, characterId, playerName, maxHp, maxHp, now);

      return this.db
        .prepare('SELECT * FROM players WHERE id = ?')
        .get(id) as unknown as PlayerRow;
    });
  }

  updatePlayerHp(playerId: string, requestedHp: number): PlayerRow | null {
    const now = new Date().toISOString();
    return this.runInTransaction(() => {
      const existing = this.db
        .prepare('SELECT * FROM players WHERE id = ?')
        .get(playerId) as PlayerRow | undefined;
      if (!existing) return null;

      const clampedHp = Math.max(0, Math.min(existing.max_hp, Math.round(requestedHp)));
      this.db
        .prepare('UPDATE players SET current_hp = ?, updated_at = ? WHERE id = ?')
        .run(clampedHp, now, playerId);

      return this.db
        .prepare('SELECT * FROM players WHERE id = ?')
        .get(playerId) as unknown as PlayerRow;
    });
  }

  applyPlayerHpDeltas(roomId: string, deltas: PlayerHpDelta[]): PlayerRow[] {
    if (deltas.length === 0) return this.listRoomPlayers(roomId);
    const now = new Date().toISOString();
    return this.runInTransaction(() => {
      for (const item of deltas) {
        if (!Number.isFinite(item.delta) || item.delta === 0) continue;
        const player = this.db
          .prepare('SELECT * FROM players WHERE room_id = ? AND character_id = ?')
          .get(roomId, item.character_id) as PlayerRow | undefined;
        if (!player) continue;
        const nextHp = Math.max(
          0,
          Math.min(player.max_hp, Math.round(player.current_hp + item.delta))
        );
        this.db
          .prepare('UPDATE players SET current_hp = ?, updated_at = ? WHERE id = ?')
          .run(nextHp, now, player.id);
      }
      return this.listRoomPlayers(roomId);
    });
  }

  upsertPendingAction(roomId: string, action: PendingPartyAction): RoomRow | null {
    return this.runInTransaction(() => {
      const room = this.getRoomById(roomId);
      if (!room) return null;
      const existing = room.world_state.pending_actions ?? [];
      const nextQueue = [
        ...existing.filter((item) => item.playerId !== action.playerId),
        action,
      ];
      const nextState: WorldState = {
        ...room.world_state,
        pending_actions: nextQueue,
      };
      this.db
        .prepare('UPDATE rooms SET world_state = ? WHERE id = ?')
        .run(JSON.stringify(nextState), roomId);
      return this.getRoomById(roomId);
    });
  }

  removePendingAction(roomId: string, playerId: string): RoomRow | null {
    return this.runInTransaction(() => {
      const room = this.getRoomById(roomId);
      if (!room) return null;
      const existing = room.world_state.pending_actions ?? [];
      const nextState: WorldState = {
        ...room.world_state,
        pending_actions: existing.filter((item) => item.playerId !== playerId),
      };
      this.db
        .prepare('UPDATE rooms SET world_state = ? WHERE id = ?')
        .run(JSON.stringify(nextState), roomId);
      return this.getRoomById(roomId);
    });
  }

  clearPendingActions(roomId: string): RoomRow | null {
    return this.runInTransaction(() => {
      const room = this.getRoomById(roomId);
      if (!room) return null;
      const nextState: WorldState = {
        ...room.world_state,
        pending_actions: [],
      };
      this.db
        .prepare('UPDATE rooms SET world_state = ? WHERE id = ?')
        .run(JSON.stringify(nextState), roomId);
      return this.getRoomById(roomId);
    });
  }

  tryLockRoom(roomId: string): { status: 'locked'; room: RoomRow } | { status: 'busy' } | { status: 'not_found' } {
    return this.runInTransaction(() => {
      const result = this.db
        .prepare('UPDATE rooms SET is_processing = 1 WHERE id = ? AND is_processing = 0')
        .run(roomId);

      if (result.changes === 1) {
        return { status: 'locked', room: this.getRoomById(roomId)! };
      }

      const existing = this.getRoomById(roomId);
      return existing ? { status: 'busy' } : { status: 'not_found' };
    });
  }

  unlockRoom(roomId: string): RoomRow | null {
    this.db.prepare('UPDATE rooms SET is_processing = 0 WHERE id = ?').run(roomId);
    return this.getRoomById(roomId);
  }

  commitTurn(params: {
    roomId: string;
    nextTurnNumber: number;
    playerSenderName: string;
    playerContent: string;
    gmNarration: string;
    oracleMeta: OracleContext;
    tableSetup: TableSetup;
    requestedRoll: RequestedRoll;
    nextChaos: number;
    nextAct: number;
    nextWorldState: WorldState;
  }): { room: RoomRow; playerMessage: MessageRow; gmMessage: MessageRow } {
    const now = new Date().toISOString();
    const playerMsgId = randomUUID();
    const gmMsgId = randomUUID();

    return this.runInTransaction(() => {
      this.db
        .prepare(
          `INSERT INTO messages (
            id, room_id, turn_number, sender_type, sender_name, content,
            oracle_meta, table_setup, requested_roll, created_at
          ) VALUES (?, ?, ?, 'PLAYER', ?, ?, NULL, NULL, NULL, ?)`
        )
        .run(
          playerMsgId,
          params.roomId,
          params.nextTurnNumber,
          params.playerSenderName,
          params.playerContent,
          now
        );

      this.db
        .prepare(
          `INSERT INTO messages (
            id, room_id, turn_number, sender_type, sender_name, content,
            oracle_meta, table_setup, requested_roll, created_at
          ) VALUES (?, ?, ?, 'GM', 'Mistrz Gry', ?, ?, ?, ?, ?)`
        )
        .run(
          gmMsgId,
          params.roomId,
          params.nextTurnNumber,
          params.gmNarration,
          JSON.stringify(params.oracleMeta),
          JSON.stringify(params.tableSetup),
          JSON.stringify(params.requestedRoll),
          now
        );

      this.db
        .prepare(
          `UPDATE rooms
           SET chaos_factor = ?, act = ?, turn_count = ?, world_state = ?,
               last_table_setup = ?, is_processing = 0
           WHERE id = ?`
        )
        .run(
          params.nextChaos,
          params.nextAct,
          params.nextTurnNumber,
          JSON.stringify(params.nextWorldState),
          JSON.stringify(params.tableSetup),
          params.roomId
        );

      const playerRow = this.db
        .prepare('SELECT * FROM messages WHERE id = ?')
        .get(playerMsgId) as unknown as RawMessageRow;
      const gmRow = this.db
        .prepare('SELECT * FROM messages WHERE id = ?')
        .get(gmMsgId) as unknown as RawMessageRow;

      return {
        room: this.getRoomById(params.roomId)!,
        playerMessage: hydrateMessage(playerRow),
        gmMessage: hydrateMessage(gmRow),
      };
    });
  }

  undoLastTurn(
    roomId: string,
    unlockOnly = false
  ): { status: 'ok'; room: RoomRow } | { status: 'busy' } | { status: 'not_found' } {
    return this.runInTransaction(() => {
      const room = this.getRoomById(roomId);
      if (!room) return { status: 'not_found' };

      if (unlockOnly || room.turn_count <= 0) {
        this.db.prepare('UPDATE rooms SET is_processing = 0 WHERE id = ?').run(roomId);
        return { status: 'ok', room: this.getRoomById(roomId)! };
      }

      if (room.is_processing) {
        return { status: 'busy' };
      }

      const undoneGm = this.db
        .prepare(
          `SELECT oracle_meta FROM messages
           WHERE room_id = ? AND turn_number = ? AND sender_type = 'GM'
           ORDER BY created_at DESC LIMIT 1`
        )
        .get(roomId, room.turn_count) as { oracle_meta: string | null } | undefined;

      this.db
        .prepare('DELETE FROM messages WHERE room_id = ? AND turn_number = ?')
        .run(roomId, room.turn_count);

      const latestGm = this.db
        .prepare(
          `SELECT table_setup FROM messages
           WHERE room_id = ? AND sender_type = 'GM'
           ORDER BY turn_number DESC, created_at DESC LIMIT 1`
        )
        .get(roomId) as { table_setup: string | null } | undefined;

      const parsedMeta = parseJson<OracleContext | null>(undoneGm?.oracle_meta ?? null, null);
      const snapshot: RoomStateSnapshot | undefined = parsedMeta?.previous_room_state;

      const restoredChaos = snapshot?.chaos_factor ?? room.chaos_factor;
      const restoredAct = snapshot?.act ?? room.act;
      const restoredWorldState = snapshot?.world_state ?? room.world_state;
      const restoredTableSetup =
        snapshot !== undefined
          ? snapshot.last_table_setup
          : parseJson<TableSetup | null>(latestGm?.table_setup ?? null, null);

      this.db
        .prepare(
          `UPDATE rooms
           SET turn_count = ?, chaos_factor = ?, act = ?, world_state = ?,
               last_table_setup = ?, is_processing = 0
           WHERE id = ?`
        )
        .run(
          room.turn_count - 1,
          restoredChaos,
          restoredAct,
          JSON.stringify(restoredWorldState),
          restoredTableSetup ? JSON.stringify(restoredTableSetup) : null,
          roomId
        );

      return { status: 'ok', room: this.getRoomById(roomId)! };
    });
  }
}

const globalForStore = globalThis as typeof globalThis & {
  __hybridGmLocalStore?: LocalGameStore;
};

export function getLocalStore(): LocalGameStore {
  if (!globalForStore.__hybridGmLocalStore) {
    const dbPath = process.env.GAME_DB_PATH || path.join(process.cwd(), 'data', 'game.db');
    globalForStore.__hybridGmLocalStore = new LocalGameStore(dbPath);
  }
  return globalForStore.__hybridGmLocalStore;
}
