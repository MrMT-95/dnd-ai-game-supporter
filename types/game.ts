export type MiniRole = 'player' | 'enemy' | 'npc';

export interface PhysicalTile {
  id: string;
  name: string;
  description: string;
}

export interface PhysicalMini {
  id: string;
  name: string;
  role: MiniRole;
}

export interface CartridgeCharacter {
  id: string;
  name: string;
  archetype: string;
  max_hp: number;
  ac: number;
  skills: string[];
  bio: string;
}

export interface OracleTables {
  actions: string[];
  themes: string[];
  random_event_focus: string[];
}

export interface StartingScene {
  narration: string;
  initial_tile: string;
  initial_minis: string[];
  initial_threads: string[];
}

export interface WorldCartridge {
  world_id: string;
  title: string;
  system_rules: string;
  initial_chaos_factor: number;
  physical_tiles: PhysicalTile[];
  physical_minis: PhysicalMini[];
  characters: CartridgeCharacter[];
  oracle_tables: OracleTables;
  starting_scene: StartingScene;
}

export interface ActiveEnemy {
  id: string;
  name: string;
  current_hp: number;
  max_hp: number;
  ac: number;
}

export interface PendingPartyAction {
  playerId: string;
  characterId: string;
  characterName: string;
  playerName: string;
  actionText: string;
  diceRoll: number | null;
  diceType: DiceType | null;
  askOracleLikelihood: OracleLikelihood | null;
  requestNewScene: boolean;
  submittedAt: string;
}

export interface InitiativeEntry {
  id: string;
  kind: 'player' | 'enemy';
  name: string;
  initiative: number;
}

export interface CombatState {
  active: boolean;
  round: number;
  active_index: number;
  order: InitiativeEntry[];
}

export type EndingType = 'VICTORY' | 'DEFEAT' | 'BITTERSWEET';

export interface LootUpdate {
  character_id: string;
  add: string[];
  remove: string[];
}

export interface PlayerHpDelta {
  character_id: string;
  delta: number;
}

export interface WorldState {
  current_tile: string | null;
  active_minis: string[];
  active_threads: string[];
  known_npcs: string[];
  summary: string;
  active_enemies?: ActiveEnemy[];
  combat?: CombatState | null;
  pending_actions?: PendingPartyAction[];
  player_inventory?: Record<string, string[]>;
  is_adventure_complete?: boolean;
  ending_type?: EndingType | null;
}

export interface TableSetup {
  tile_to_place: string | null;
  spawn_minis: string[];
  remove_minis: string[];
  layout_hint: string;
}

export type DiceType = 'd4' | 'd6' | 'd8' | 'd10' | 'd12' | 'd20' | 'd100';

export interface RequestedRoll {
  target_player: string | null;
  skill: string | null;
  dc: number | null;
  dice?: DiceType | null;
}

export interface TurnResponseSchema {
  narration: string;
  table_setup: TableSetup;
  requested_roll: RequestedRoll;
  chaos_delta: -1 | 0 | 1;
  advance_act: boolean;
  suggested_actions: string[];
  active_enemies: ActiveEnemy[];
  loot_updates: LootUpdate[];
  player_hp_deltas: PlayerHpDelta[];
  is_adventure_complete: boolean;
  ending_type: EndingType | null;
}

export type OracleLikelihood = 'unlikely' | 'even' | 'likely';

export type FateOutcome =
  | 'EXCEPTIONAL_YES'
  | 'YES'
  | 'NO'
  | 'EXCEPTIONAL_NO';

export type SceneCheckOutcome = 'NORMAL' | 'ALTERED' | 'INTERRUPT';

export interface FateResult {
  likelihood: OracleLikelihood;
  chaosFactor: number;
  roll: number;
  threshold: number;
  outcome: FateOutcome;
  randomEventTriggered: boolean;
}

export interface SceneCheckResult {
  chaosFactor: number;
  roll: number;
  outcome: SceneCheckOutcome;
}

export interface InspirationResult {
  action: string;
  theme: string;
  randomEventFocus: string | null;
}

export interface RoomStateSnapshot {
  chaos_factor: number;
  act: number;
  world_state: WorldState;
  last_table_setup: TableSetup | null;
}

export interface OracleContext {
  fate: FateResult | null;
  sceneCheck: SceneCheckResult | null;
  inspiration: InspirationResult | null;
  summaryForPrompt: string;
  previous_room_state?: RoomStateSnapshot;
  suggested_actions?: string[];
  loot_updates?: LootUpdate[];
  monster_attack_summary?: string | null;
}

export type SenderType = 'PLAYER' | 'GM' | 'SYSTEM';

export interface RoomRow {
  id: string;
  code: string;
  world_id: string;
  chaos_factor: number;
  act: number;
  turn_count: number;
  is_processing: boolean;
  world_state: WorldState;
  last_table_setup: TableSetup | null;
  created_at: string;
}

export interface PlayerRow {
  id: string;
  room_id: string;
  character_id: string;
  player_name: string;
  current_hp: number;
  max_hp: number;
  updated_at: string;
}

export interface MessageRow {
  id: string;
  room_id: string;
  turn_number: number;
  sender_type: SenderType;
  sender_name: string;
  content: string;
  oracle_meta: OracleContext | null;
  table_setup: TableSetup | null;
  requested_roll: RequestedRoll | null;
  created_at: string;
}

export type GameLanguage = 'pl' | 'en';

export interface MonsterAttackInput {
  enemyId: string;
  targetPlayerId: string;
  attackRoll: number;
  damageRoll?: number | null;
  damageDice?: DiceType | null;
}

export interface TurnRequestPayload {
  roomId: string;
  playerId: string;
  actionText: string;
  diceRoll?: number | null;
  diceType?: DiceType | null;
  askOracleLikelihood?: OracleLikelihood | null;
  requestNewScene?: boolean;
  language?: GameLanguage;
  resolvePartyQueue?: boolean;
  monsterAttack?: MonsterAttackInput | null;
}

export interface StoredPlayerSession {
  roomCode: string;
  roomId: string;
  playerId: string;
  characterId: string;
  playerName: string;
}
