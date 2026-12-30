import { GoogleGenAI, ThinkingLevel, Type, type Schema } from '@google/genai';
import type {
  ActiveEnemy,
  DiceType,
  GameLanguage,
  MessageRow,
  OracleContext,
  PlayerRow,
  RoomRow,
  TableSetup,
  TurnResponseSchema,
  WorldCartridge,
  WorldState,
} from '@/types/game';

const DEFAULT_MODEL = process.env.AI_MODEL || 'gemini-4-hydrogen';
const FAST_MODEL = process.env.AI_FAST_MODEL || 'gemini-3.5-flash-lite';
const DEFAULT_FALLBACK_CHAIN = [
  'gemini-3.6-flash',
  'gemini-helium',
  FAST_MODEL,
];

export function parseFallbackModels(
  rawList: string | undefined,
  primaryModel: string
): string[] {
  const source =
    rawList && rawList.trim().length > 0
      ? rawList.split(',')
      : DEFAULT_FALLBACK_CHAIN;

  const seen = new Set<string>([primaryModel.trim()]);
  const result: string[] = [];

  for (const entry of source) {
    const cleaned = entry.trim();
    if (cleaned.length > 0 && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
    }
  }

  return result;
}

const FALLBACK_MODELS = parseFallbackModels(
  process.env.AI_FALLBACK_MODELS || process.env.AI_FALLBACK_MODEL,
  DEFAULT_MODEL
);

const THINKING_LEVELS: Record<string, ThinkingLevel> = {
  MINIMAL: ThinkingLevel.MINIMAL,
  LOW: ThinkingLevel.LOW,
  MEDIUM: ThinkingLevel.MEDIUM,
  HIGH: ThinkingLevel.HIGH,
};

const DEFAULT_THINKING_LEVEL: ThinkingLevel =
  THINKING_LEVELS[(process.env.AI_THINKING_LEVEL || 'MEDIUM').trim().toUpperCase()] ??
  ThinkingLevel.MEDIUM;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    throw new Error('Missing AI_API_KEY environment variable for Gemini GM client.');
  }
  return new GoogleGenAI({ apiKey });
}

const TURN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    narration: {
      type: Type.STRING,
      description: 'Atmospheric Polish narration of the scene outcome (2-3 short paragraphs).',
    },
    table_setup: {
      type: Type.OBJECT,
      properties: {
        tile_to_place: {
          type: Type.STRING,
          nullable: true,
          description: 'Exact tile ID from inventory when changing location, or null to keep current tile.',
        },
        spawn_minis: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Exact mini IDs to place on the physical board.',
        },
        remove_minis: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: 'Exact mini IDs to remove from the physical board.',
        },
        layout_hint: {
          type: Type.STRING,
          description: 'Short Polish instruction on how to arrange minis on the table.',
        },
      },
      required: ['tile_to_place', 'spawn_minis', 'remove_minis', 'layout_hint'],
    },
    requested_roll: {
      type: Type.OBJECT,
      properties: {
        target_player: {
          type: Type.STRING,
          nullable: true,
          description: 'Name of the character asked to roll next, or null if no roll is needed.',
        },
        skill: {
          type: Type.STRING,
          nullable: true,
          description: 'Polish skill name for the requested d20 check, or null.',
        },
        dc: {
          type: Type.INTEGER,
          nullable: true,
          description: 'Target DC (10, 14, or 18) for d20 checks, or null for damage/healing/other rolls.',
        },
        dice: {
          type: Type.STRING,
          nullable: true,
          description: 'Die type to roll: d20 for skill/attack checks, or d4/d6/d8/d10/d12/d100 for damage, healing, or special effects, or null.',
        },
      },
      required: ['target_player', 'skill', 'dc', 'dice'],
    },
    chaos_delta: {
      type: Type.INTEGER,
      description: 'Change to Chaos Factor: -1 if players gained control, 0 neutral, 1 if situation escalated.',
    },
    advance_act: {
      type: Type.BOOLEAN,
      description: 'True only when the story clearly transitions to the next Act (Act 1 -> 2 or 2 -> 3).',
    },
    suggested_actions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Exactly 3 short, distinct action ideas players could take next (1 cautious/investigative, 1 bold/magical, 1 clever/social), written as concise imperative or first-person prompts in the response language.',
    },
    active_enemies: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: {
            type: Type.STRING,
            description: 'Exact mini ID from inventory for an active enemy on the board.',
          },
          name: {
            type: Type.STRING,
            description: 'Display name of the enemy in the response language.',
          },
          current_hp: {
            type: Type.INTEGER,
            description: 'Remaining HP of this enemy (0 if just defeated).',
          },
          max_hp: {
            type: Type.INTEGER,
            description: 'Maximum HP (14-22 for regular foes, 30-40 for a boss).',
          },
          ac: {
            type: Type.INTEGER,
            description: 'Armor Class (12-16).',
          },
        },
        required: ['id', 'name', 'current_hp', 'max_hp', 'ac'],
      },
      description:
        'Active enemies currently in combat/confrontation on the board with their remaining HP and AC. Empty array [] when no enemies are fighting.',
    },
  },
  required: [
    'narration',
    'table_setup',
    'requested_roll',
    'chaos_delta',
    'advance_act',
    'suggested_actions',
    'active_enemies',
  ],
};

const WORLD_STATE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    active_threads: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Up to 5 active Polish story threads.',
    },
    known_npcs: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: 'Up to 8 important NPC names/roles encountered so far.',
    },
    summary: {
      type: Type.STRING,
      description: 'Concise Polish campaign recap (max 4 sentences).',
    },
  },
  required: ['active_threads', 'known_npcs', 'summary'],
};

export function sanitizeTurnResponse(
  raw: Partial<TurnResponseSchema>,
  cartridge: WorldCartridge
): TurnResponseSchema {
  const validTileIds = new Set(cartridge.physical_tiles.map((t) => t.id));
  const validMiniIds = new Set(cartridge.physical_minis.map((m) => m.id));

  const rawTile = raw.table_setup?.tile_to_place;
  const tileToPlace =
    typeof rawTile === 'string' && validTileIds.has(rawTile) ? rawTile : null;

  const filterMinis = (list: unknown): string[] => {
    if (!Array.isArray(list)) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    for (const item of list) {
      if (typeof item === 'string' && validMiniIds.has(item) && !seen.has(item)) {
        seen.add(item);
        result.push(item);
      }
    }
    return result;
  };

  const rawDelta = typeof raw.chaos_delta === 'number' ? raw.chaos_delta : 0;
  const chaosDelta: -1 | 0 | 1 = rawDelta > 0 ? 1 : rawDelta < 0 ? -1 : 0;

  const rawDc = raw.requested_roll?.dc;
  const dc =
    typeof rawDc === 'number' && Number.isFinite(rawDc)
      ? Math.max(5, Math.min(25, Math.round(rawDc)))
      : null;

  const suggestedActions: string[] = [];
  if (Array.isArray(raw.suggested_actions)) {
    const seenSuggestions = new Set<string>();
    for (const item of raw.suggested_actions) {
      if (typeof item !== 'string') continue;
      const cleaned = item.trim();
      if (cleaned.length > 0 && !seenSuggestions.has(cleaned.toLowerCase())) {
        seenSuggestions.add(cleaned.toLowerCase());
        suggestedActions.push(cleaned);
        if (suggestedActions.length === 3) break;
      }
    }
  }

  const validDiceTypes = new Set<DiceType>(['d4', 'd6', 'd8', 'd10', 'd12', 'd20', 'd100']);
  const rawDice =
    typeof raw.requested_roll?.dice === 'string'
      ? raw.requested_roll.dice.trim().toLowerCase()
      : '';
  const requestedDice: DiceType | null = validDiceTypes.has(rawDice as DiceType)
    ? (rawDice as DiceType)
    : null;

  const miniById = new Map(cartridge.physical_minis.map((m) => [m.id, m]));
  const removedSet = new Set(filterMinis(raw.table_setup?.remove_minis));
  const activeEnemies: ActiveEnemy[] = [];
  if (Array.isArray(raw.active_enemies)) {
    const seenEnemies = new Set<string>();
    for (const item of raw.active_enemies) {
      if (!item || typeof item !== 'object') continue;
      const e = item as Partial<ActiveEnemy>;
      if (typeof e.id !== 'string' || !validMiniIds.has(e.id) || seenEnemies.has(e.id)) {
        continue;
      }
      if (removedSet.has(e.id)) continue;
      const maxHp =
        typeof e.max_hp === 'number' && Number.isFinite(e.max_hp)
          ? Math.max(1, Math.min(200, Math.round(e.max_hp)))
          : 18;
      const currentHp =
        typeof e.current_hp === 'number' && Number.isFinite(e.current_hp)
          ? Math.max(0, Math.min(maxHp, Math.round(e.current_hp)))
          : maxHp;
      if (currentHp <= 0) continue;
      const ac =
        typeof e.ac === 'number' && Number.isFinite(e.ac)
          ? Math.max(8, Math.min(25, Math.round(e.ac)))
          : 13;
      const fallbackName = miniById.get(e.id)?.name ?? e.id;
      const name =
        typeof e.name === 'string' && e.name.trim().length > 0
          ? e.name.trim()
          : fallbackName;

      seenEnemies.add(e.id);
      activeEnemies.push({ id: e.id, name, current_hp: currentHp, max_hp: maxHp, ac });
    }
  }

  return {
    narration:
      typeof raw.narration === 'string' && raw.narration.trim().length > 0
        ? raw.narration.trim()
        : 'Zapada napięta cisza. Cienie na ścianach zdają się poruszać w rytm waszych oddechów.',
    table_setup: {
      tile_to_place: tileToPlace,
      spawn_minis: filterMinis(raw.table_setup?.spawn_minis),
      remove_minis: filterMinis(raw.table_setup?.remove_minis),
      layout_hint:
        typeof raw.table_setup?.layout_hint === 'string'
          ? raw.table_setup.layout_hint.trim()
          : '',
    },
    requested_roll: {
      target_player:
        typeof raw.requested_roll?.target_player === 'string' &&
        raw.requested_roll.target_player.trim().length > 0
          ? raw.requested_roll.target_player.trim()
          : null,
      skill:
        typeof raw.requested_roll?.skill === 'string' &&
        raw.requested_roll.skill.trim().length > 0
          ? raw.requested_roll.skill.trim()
          : null,
      dc,
      dice: requestedDice,
    },
    chaos_delta: chaosDelta,
    advance_act: Boolean(raw.advance_act),
    suggested_actions: suggestedActions,
    active_enemies: activeEnemies,
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isQuotaExhaustedError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : NaN;

  return status === 429 || /\b429\b|RESOURCE_EXHAUSTED|exceeded your current quota/i.test(message);
}

export function isRetryableAiError(error: unknown): boolean {
  const message =
    error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : NaN;

  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  return /\b(?:429|500|502|503|504)\b|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|timed out/i.test(
    message
  );
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms.`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export interface GenerateGmTurnParams {
  cartridge: WorldCartridge;
  room: RoomRow;
  players: PlayerRow[];
  recentMessages: MessageRow[];
  actingPlayerName: string;
  actingCharacterName: string;
  actionText: string;
  diceRoll?: number | null;
  diceType?: DiceType | null;
  oracleContext: OracleContext;
  language?: GameLanguage;
}

export async function generateGmTurn(
  params: GenerateGmTurnParams
): Promise<TurnResponseSchema> {
  const {
    cartridge,
    room,
    players,
    recentMessages,
    actingPlayerName,
    actingCharacterName,
    actionText,
    diceRoll,
    diceType = 'd20',
    oracleContext,
    language = 'pl',
  } = params;

  const tilesInventory = cartridge.physical_tiles
    .map((t) => `- ${t.id}: ${t.name} (${t.description})`)
    .join('\n');

  const minisInventory = cartridge.physical_minis
    .map((m) => `- ${m.id}: ${m.name} [${m.role}]`)
    .join('\n');

  const partySummary = players
    .map((p) => {
      const char = cartridge.characters.find((c) => c.id === p.character_id);
      return `- ${char?.name ?? p.character_id} (gracz: ${p.player_name}, HP: ${p.current_hp}/${p.max_hp}, AC: ${char?.ac ?? 12}, archetyp: ${char?.archetype ?? 'Uczeń'})`;
    })
    .join('\n');

  const historyText = recentMessages
    .map((m) => `[${m.sender_type} - ${m.sender_name}]: ${m.content}`)
    .join('\n');

  const nextTurn = room.turn_count + 1;
  const actGuidance =
    room.act === 1
      ? `Akt 1 (Wprowadzenie i Śledztwo): buduj klimat i napięcie, podrzucaj tropy oraz cele, nie ujawniaj jeszcze finałowego zagrożenia.${
          nextTurn < 4
            ? ' Nie ustawiaj jeszcze advance_act=true (zbyt wcześnie na Akt 2 — daj drużynie najpierw zbadać zamek i zebrać tropy).'
            : ''
        }`
      : room.act === 2
        ? `Akt 2 (Komplikacja i Eskalacja): podnoś stawkę, wprowadzaj przeszkody, zwroty akcji i poważniejszych przeciwników, prowadząc drużynę ku kulminacji.${
            nextTurn < 8
              ? ' Nie ustawiaj jeszcze advance_act=true (zbyt wcześnie na finał — rozwiń komplikacje w Akcie 2).'
              : ''
          }`
        : 'Akt 3 (Kulminacja i Finał): rozegraj decydującą konfrontację i domknij główne wątki przygody.';

  const languageDirective =
    language === 'en'
      ? 'Always respond strictly in English (narration, layout_hint, requested_roll.skill, suggested_actions) in JSON matching the schema. Translate any Polish cartridge lore/terms naturally into English.'
      : 'Zawsze odpowiadaj wyłącznie po polsku w formacie JSON zgodnym ze schematem (w tym suggested_actions jako 3 krótkie, zróżnicowane propozycje dalszych działań graczy).';

  const systemInstruction = [
    `Jesteś bezstronnym Mistrzem Gry (AI GM) w hybrydowej grze planszowo-fabularnej "${cartridge.title}".`,
    languageDirective,
    `ZASADY SYSTEMU: ${cartridge.system_rules}`,
    `TEMPO AKTU (Akt ${room.act}/3, Tura ${room.turn_count + 1}, Poziom Chaosu ${room.chaos_factor}/9): ${actGuidance}`,
    'DOSTĘPNE FIZYCZNE KAFELKI (używaj WYŁĄCZNIE tych dokładnych ID w tile_to_place lub null):',
    tilesInventory,
    'DOSTĘPNE FIZYCZNE FIGURKI (używaj WYŁĄCZNIE tych dokładnych ID w spawn_minis i remove_minis):',
    minisInventory,
    'ZASADA ABSOLUTNEJ PRAWDY WYROCZNI: Wynik deterministycznego silnika Wyroczni poniżej jest niepodważalnym faktem fabularnym. Musisz wpleść go w narrację (np. EXCEPTIONAL_YES = spektakularny zwrot na korzyść graczy, EXCEPTIONAL_NO = poważna komplikacja, INTERRUPT = nagłe przerwanie planowanej sceny, ALTERED = scena wygląda inaczej niż oczekiwano).',
    'Nie wymyślaj ID kafelków ani figurek spoza list. Jeśli gracze nie zmieniają lokacji, ustaw tile_to_place na null. Jeśli nie potrzeba rzutu w następnym kroku, ustaw pola requested_roll na null.',
    'WALKA I HP PRZECIWNIKÓW (active_enemies): Kiedy na planszy pojawia się wróg do walki, dodaj go do active_enemies z pasującym HP (14-22 dla zwykłego wroga, 30-40 dla bossa) i AC (12-16), a po każdym udanym ataku graczy zmniejszaj jego current_hp. Gdy wróg padnie (0 HP), usuń go z active_enemies i dodaj jego ID do remove_minis. Poza walką zwracaj active_enemies: [].',
    'PEŁNY ZESTAW KOŚCI D&D: Gracze mają na stole fizyczne kości k4, k6, k8, k10, k12, k20 i k100. Używaj d20 do testów umiejętności/ataków (z DC 10/14/18), a gdy pasuje fabularnie (np. obrażenia od zaklęcia, leczenie eliksirem, losowy efekt), możesz poprosić o rzut d4/d6/d8/d10/d12/d100 w requested_roll.dice i adekwatnie zinterpretować wpisany przez gracza wynik tej konkretnej kości.',
  ].join('\n\n');

  const rollDieLabel = (diceType ?? 'd20').replace(/^d/, 'k');
  const userPrompt = [
    `AKTUALNY STAN ŚWIATA: ${JSON.stringify(room.world_state)}`,
    `DRUŻYNA:\n${partySummary || '- Brak danych drużyny'}`,
    `OSTATNIA HISTORIA:\n${historyText || '(Początek przygody)'}`,
    `WYNIK WYROCZNI (PRAWDA ABSOLUTNA): ${oracleContext.summaryForPrompt}`,
    `AKCJA GRACZA: ${actingCharacterName} (${actingPlayerName}) deklaruje: "${actionText}"${
      typeof diceRoll === 'number' ? ` [Fizyczny rzut kością ${rollDieLabel}: ${diceRoll}]` : ''
    }`,
  ].join('\n\n');

  const ai = getAiClient();
  const attempts: Array<{
    model: string;
    thinkingLevel: ThinkingLevel;
    delayMs: number;
    isSameModelRetry?: boolean;
  }> = [
    { model: DEFAULT_MODEL, thinkingLevel: DEFAULT_THINKING_LEVEL, delayMs: 0 },
    {
      model: DEFAULT_MODEL,
      thinkingLevel: DEFAULT_THINKING_LEVEL,
      delayMs: 1_500,
      isSameModelRetry: true,
    },
    ...FALLBACK_MODELS.map((model) => ({
      model,
      thinkingLevel: ThinkingLevel.LOW,
      delayMs: 300,
    })),
  ];

  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
  let lastError: unknown = null;
  let skipSameModelRetry = false;

  for (let i = 0; i < attempts.length; i += 1) {
    const attempt = attempts[i];
    if (skipSameModelRetry && attempt.isSameModelRetry) {
      continue;
    }
    if (attempt.delayMs > 0) {
      await sleep(attempt.delayMs);
    }

    try {
      response = await withTimeout(
        ai.models.generateContent({
          model: attempt.model,
          contents: userPrompt,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel: attempt.thinkingLevel },
            responseMimeType: 'application/json',
            responseSchema: TURN_RESPONSE_SCHEMA,
            temperature: 0.8,
          },
        }),
        45_000,
        `Gemini GM turn (${attempt.model})`
      );
      break;
    } catch (error) {
      lastError = error;
      if (isQuotaExhaustedError(error)) {
        skipSameModelRetry = true;
      }
      const hasNext = i < attempts.length - 1;
      if (!hasNext || !isRetryableAiError(error)) {
        throw error;
      }
    }
  }

  if (!response) {
    throw lastError ?? new Error('Gemini GM turn failed.');
  }

  const text = response.text;
  if (!text) {
    throw new Error('Gemini returned an empty response for GM turn.');
  }

  const parsed = JSON.parse(text) as Partial<TurnResponseSchema>;
  return sanitizeTurnResponse(parsed, cartridge);
}

export interface CompressWorldStateParams {
  previousState: WorldState;
  tableSetup: TableSetup;
  narration: string;
  actionText: string;
  cartridge: WorldCartridge;
  language?: GameLanguage;
  activeEnemies?: ActiveEnemy[];
}

export async function compressWorldState(
  params: CompressWorldStateParams
): Promise<WorldState> {
  const {
    previousState,
    tableSetup,
    narration,
    actionText,
    cartridge,
    language = 'pl',
    activeEnemies = [],
  } = params;
  const validMiniIds = new Set(cartridge.physical_minis.map((m) => m.id));

  const nextTile = tableSetup.tile_to_place ?? previousState.current_tile;
  const activeSet = new Set(
    (previousState.active_minis ?? []).filter((id) => validMiniIds.has(id))
  );
  for (const removed of tableSetup.remove_minis) {
    activeSet.delete(removed);
  }
  for (const spawned of tableSetup.spawn_minis) {
    if (validMiniIds.has(spawned)) {
      activeSet.add(spawned);
    }
  }
  const activeMinis = Array.from(activeSet);

  const deterministicFallback: WorldState = {
    current_tile: nextTile,
    active_minis: activeMinis,
    active_threads: previousState.active_threads ?? [],
    known_npcs: previousState.known_npcs ?? [],
    summary: previousState.summary ?? '',
    active_enemies: activeEnemies,
  };

  try {
    const ai = getAiClient();
    const prompt = [
      language === 'en'
        ? 'Update the concise RPG campaign memory after the latest turn (in English).'
        : 'Zaktualizuj zwięzłą pamięć kampanii RPG po ostatniej turze (po polsku).',
      `Poprzedni stan: ${JSON.stringify({
        active_threads: previousState.active_threads,
        known_npcs: previousState.known_npcs,
        summary: previousState.summary,
      })}`,
      `Akcja gracza: ${actionText}`,
      `Narracja GM: ${narration}`,
    ].join('\n\n');

    const response = await withTimeout(
      ai.models.generateContent({
        model: FAST_MODEL,
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: WORLD_STATE_SCHEMA,
          temperature: 0.2,
        },
      }),
      15_000,
      'Gemini memory compression'
    );

    if (!response.text) {
      return deterministicFallback;
    }

    const parsed = JSON.parse(response.text) as Partial<
      Pick<WorldState, 'active_threads' | 'known_npcs' | 'summary'>
    >;

    return {
      current_tile: nextTile,
      active_minis: activeMinis,
      active_threads: Array.isArray(parsed.active_threads)
        ? parsed.active_threads.filter((x): x is string => typeof x === 'string').slice(0, 6)
        : deterministicFallback.active_threads,
      known_npcs: Array.isArray(parsed.known_npcs)
        ? parsed.known_npcs.filter((x): x is string => typeof x === 'string').slice(0, 10)
        : deterministicFallback.known_npcs,
      summary:
        typeof parsed.summary === 'string' && parsed.summary.trim().length > 0
          ? parsed.summary.trim()
          : deterministicFallback.summary,
      active_enemies: activeEnemies,
    };
  } catch {
    return deterministicFallback;
  }
}
