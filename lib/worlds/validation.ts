import type {
  CartridgeCharacter,
  MiniRole,
  PhysicalMini,
  PhysicalTile,
  WorldCartridge,
} from '../../types/game.ts';

export const BUILTIN_WORLD_IDS = ['ashen_academy_1895'] as const;

const BUILTIN_WORLD_SET = new Set<string>(BUILTIN_WORLD_IDS);

export const WORLD_ID_PATTERN = /^[a-z0-9][a-z0-9_-]{1,48}$/;

const VALID_MINI_ROLES = new Set<MiniRole>(['player', 'npc', 'enemy']);

const POLISH_CHAR_MAP: Record<string, string> = {
  ą: 'a',
  ć: 'c',
  ę: 'e',
  ł: 'l',
  ń: 'n',
  ó: 'o',
  ś: 's',
  ź: 'z',
  ż: 'z',
  Ą: 'A',
  Ć: 'C',
  Ę: 'E',
  Ł: 'L',
  Ń: 'N',
  Ó: 'O',
  Ś: 'S',
  Ź: 'Z',
  Ż: 'Z',
};

function stripDiacritics(value: string): string {
  return value
    .replace(/[ąćęłńóśźżĄĆĘŁŃÓŚŹŻ]/g, (ch) => POLISH_CHAR_MAP[ch] ?? ch)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function isBuiltinWorld(worldId: string): boolean {
  return BUILTIN_WORLD_SET.has(worldId.trim());
}

export function slugifyWorldId(input: string): string {
  const cleaned = stripDiacritics(input)
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^[_-]+|[_-]+$/g, '')
    .replace(/_+/g, '_')
    .slice(0, 48);

  if (cleaned.length >= 2 && /^[a-z0-9]/.test(cleaned)) {
    return cleaned;
  }
  return 'nowy_swiat';
}

export function slugifyEntityId(
  prefix: string,
  input: string,
  fallbackIndex: number
): string {
  const cleaned = stripDiacritics(input)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);

  if (cleaned.length > 0) {
    return `${prefix}_${cleaned}`;
  }
  return `${prefix}_${fallbackIndex}`;
}

export const DEFAULT_ORACLE_ACTIONS = [
  'Ujawnia',
  'Zdradza',
  'Pieczętuje',
  'Śledzi',
  'Zakłóca',
  'Chroni',
  'Wzywa',
  'Niszczy',
  'Ukrywa',
  'Ostrzega',
  'Manipuluje',
  'Osacza',
];

export const DEFAULT_ORACLE_THEMES = [
  'Ukryty Trop',
  'Zdrada Sojusznika',
  'Starożytny Artefakt',
  'Złamana Przysięga',
  'Nieoczekiwany Świadek',
  'Tajne Przejście',
  'Cień z Przeszłości',
  'Zaginiony Przedmiot',
  'Pułapka',
  'Zakazana Wiedza',
  'Nagła Zmiana Pogody',
  'Sekret Bohatera',
];

export const DEFAULT_ORACLE_EVENT_FOCUS = [
  'Niespodziewany ruch przeciwnika',
  'Pojawia się niespodziewany sojusznik',
  'Odkrycie ukrytego śladu',
  'Zagrożenie dla ważnego wątku',
  'Nagła komplikacja w otoczeniu',
  'Sekret jednego z bohaterów daje o sobie znać',
  'Fałszywy trop okazuje się pułapką',
  'Czas zaczyna naglić bardziej niż sądzono',
];

export function createDefaultWorldDraft(): WorldCartridge {
  return {
    world_id: 'moj_scenariusz',
    title: 'Nowa Przygoda',
    system_rules:
      'Hybrydowy one-shot d20 na fizycznym stole. Progi trudności (DC): 10 łatwy, 14 standardowy, 18 trudny. Gracze rzucają fizyczną kością k20 i wpisują wynik; przy porażce wprowadzaj ciekawe komplikacje fabularne zamiast blokować akcję. Struktura 3 aktów: Akt 1 (Wprowadzenie i Śledztwo), Akt 2 (Eskalacja), Akt 3 (Finał).',
    initial_chaos_factor: 5,
    characters: [
      {
        id: 'CHAR_BOHATER_1',
        name: 'Kaelen',
        archetype: 'Zwiadowca / Szermierz',
        max_hp: 22,
        ac: 14,
        skills: ['Walka (+4)', 'Skradanie (+3)', 'Spostrzegawczość (+3)'],
        bio: 'Opanowany tropiciel, który zawsze sprawdza wyjścia ewakuacyjne.',
      },
      {
        id: 'CHAR_BOHATER_2',
        name: 'Mira',
        archetype: 'Badaczka / Alchemiczka',
        max_hp: 20,
        ac: 13,
        skills: ['Wiedza (+4)', 'Alchemia (+3)', 'Perswazja (+2)'],
        bio: 'Ciekawska uczona z torbą pełną notatek i dziwnych fiolek.',
      },
    ],
    physical_tiles: [
      {
        id: 'TILE_START',
        name: 'Karczma pod Mgłą',
        description:
          'Półmroczna izba z kominkiem, skrzypiącymi ławami i przytłumionymi rozmowami podróżnych.',
      },
      {
        id: 'TILE_PLAC',
        name: 'Stary Rynek',
        description:
          'Bruk spowity wieczorną mgłą, gasnące latarnie i wąskie zaułki prowadzące w głąb miasta.',
      },
    ],
    physical_minis: [
      { id: 'PLAYER_1', name: 'Bohater 1 (Kaelen)', role: 'player' },
      { id: 'PLAYER_2', name: 'Bohater 2 (Mira)', role: 'player' },
      { id: 'NPC_STRAZNIK', name: 'Nocny Strażnik', role: 'npc' },
      { id: 'ENEMY_CIEN', name: 'Tajemniczy Prześladowca', role: 'enemy' },
    ],
    oracle_tables: {
      actions: [...DEFAULT_ORACLE_ACTIONS],
      themes: [...DEFAULT_ORACLE_THEMES],
      random_event_focus: [...DEFAULT_ORACLE_EVENT_FOCUS],
    },
    starting_scene: {
      narration:
        'Wieczorna mgła opada na miasto, gdy przy Waszym stoliku pojawia się zdyszany posłaniec z zapieczętowanym listem. Zanim zdążycie go otworzyć, za oknem rozlega się dźwięk tłuczonego szkła i krzyk na ulicy. Co robicie?',
      initial_tile: 'TILE_START',
      initial_minis: ['PLAYER_1', 'PLAYER_2'],
      initial_threads: [
        'Zapieczętowany list od nieznanego nadawcy',
        'Tajemniczy krzyk i hałas tuż za oknem',
      ],
    },
  };
}

export type CartridgeValidationResult =
  | { ok: true; cartridge: WorldCartridge }
  | { ok: false; errors: string[] };

function nonEmptyString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function cleanStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0);
}

export function validateWorldCartridge(raw: unknown): CartridgeValidationResult {
  const errors: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Plik scenariusza musi być obiektem JSON.'] };
  }

  const obj = raw as Record<string, unknown>;

  const worldId = nonEmptyString(obj.world_id);
  if (!worldId) {
    errors.push('Podaj identyfikator scenariusza (world_id).');
  } else if (!WORLD_ID_PATTERN.test(worldId)) {
    errors.push(
      'Identyfikator scenariusza może zawierać tylko małe litery a-z, cyfry, "_" i "-" (2–49 znaków).'
    );
  }

  const title = nonEmptyString(obj.title);
  if (!title) {
    errors.push('Podaj tytuł scenariusza.');
  }

  const systemRules = nonEmptyString(obj.system_rules);
  if (!systemRules) {
    errors.push('Opisz zasady systemu (system_rules).');
  }

  const rawChaos =
    typeof obj.initial_chaos_factor === 'number'
      ? Math.round(obj.initial_chaos_factor)
      : NaN;
  const initialChaos = Number.isFinite(rawChaos)
    ? Math.max(1, Math.min(9, rawChaos))
    : 5;
  if (!Number.isFinite(rawChaos) || rawChaos < 1 || rawChaos > 9) {
    errors.push('Początkowy poziom Chaosu musi być liczbą od 1 do 9.');
  }

  // Physical tiles
  const physicalTiles: PhysicalTile[] = [];
  const tileIdSet = new Set<string>();
  if (!Array.isArray(obj.physical_tiles) || obj.physical_tiles.length === 0) {
    errors.push('Dodaj przynajmniej jeden fizyczny kafelek lokacji.');
  } else {
    obj.physical_tiles.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Kafelek #${index + 1} ma nieprawidłowy format.`);
        return;
      }
      const tile = item as Record<string, unknown>;
      const id = nonEmptyString(tile.id);
      const name = nonEmptyString(tile.name);
      const description = nonEmptyString(tile.description);
      if (!id || !name) {
        errors.push(`Kafelek #${index + 1} wymaga ID oraz nazwy.`);
        return;
      }
      if (tileIdSet.has(id)) {
        errors.push(`Zduplikowane ID kafelka: ${id}.`);
        return;
      }
      tileIdSet.add(id);
      physicalTiles.push({ id, name, description });
    });
  }

  // Physical minis
  const physicalMinis: PhysicalMini[] = [];
  const miniIdSet = new Set<string>();
  if (!Array.isArray(obj.physical_minis) || obj.physical_minis.length === 0) {
    errors.push('Dodaj przynajmniej jedną fizyczną figurkę.');
  } else {
    obj.physical_minis.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Figurka #${index + 1} ma nieprawidłowy format.`);
        return;
      }
      const mini = item as Record<string, unknown>;
      const id = nonEmptyString(mini.id);
      const name = nonEmptyString(mini.name);
      const role = mini.role as MiniRole;
      if (!id || !name) {
        errors.push(`Figurka #${index + 1} wymaga ID oraz nazwy.`);
        return;
      }
      if (!VALID_MINI_ROLES.has(role)) {
        errors.push(
          `Figurka ${id} musi mieć rolę: player, npc lub enemy.`
        );
        return;
      }
      if (miniIdSet.has(id)) {
        errors.push(`Zduplikowane ID figurki: ${id}.`);
        return;
      }
      miniIdSet.add(id);
      physicalMinis.push({ id, name, role });
    });
  }

  // Characters
  const characters: CartridgeCharacter[] = [];
  const charIdSet = new Set<string>();
  if (!Array.isArray(obj.characters) || obj.characters.length === 0) {
    errors.push('Dodaj przynajmniej jedną grywalną postać.');
  } else {
    obj.characters.forEach((item, index) => {
      if (!item || typeof item !== 'object') {
        errors.push(`Postać #${index + 1} ma nieprawidłowy format.`);
        return;
      }
      const ch = item as Record<string, unknown>;
      const id = nonEmptyString(ch.id);
      const name = nonEmptyString(ch.name);
      const archetype = nonEmptyString(ch.archetype) || 'Bohater';
      const maxHp = typeof ch.max_hp === 'number' ? Math.round(ch.max_hp) : NaN;
      const ac = typeof ch.ac === 'number' ? Math.round(ch.ac) : NaN;
      const skills = cleanStringList(ch.skills);
      const bio = nonEmptyString(ch.bio);

      if (!id || !name) {
        errors.push(`Postać #${index + 1} wymaga ID oraz imienia.`);
        return;
      }
      if (!Number.isFinite(maxHp) || maxHp < 1 || maxHp > 999) {
        errors.push(`Postać ${name} musi mieć poprawne Max HP (1–999).`);
        return;
      }
      if (!Number.isFinite(ac) || ac < 1 || ac > 40) {
        errors.push(`Postać ${name} musi mieć poprawne AC (1–40).`);
        return;
      }
      if (charIdSet.has(id)) {
        errors.push(`Zduplikowane ID postaci: ${id}.`);
        return;
      }
      charIdSet.add(id);
      characters.push({ id, name, archetype, max_hp: maxHp, ac, skills, bio });
    });
  }

  // Oracle tables (fallback to defaults only if completely omitted? Better: require non-empty lists)
  const rawOracle =
    obj.oracle_tables && typeof obj.oracle_tables === 'object'
      ? (obj.oracle_tables as Record<string, unknown>)
      : null;

  const actions = cleanStringList(rawOracle?.actions);
  const themes = cleanStringList(rawOracle?.themes);
  const randomEventFocus = cleanStringList(rawOracle?.random_event_focus);

  if (actions.length === 0) {
    errors.push('Tabela Wyroczni "Akcje" musi zawierać przynajmniej 1 pozycję.');
  }
  if (themes.length === 0) {
    errors.push('Tabela Wyroczni "Motywy" musi zawierać przynajmniej 1 pozycję.');
  }
  if (randomEventFocus.length === 0) {
    errors.push(
      'Tabela Wyroczni "Fokus wydarzeń" musi zawierać przynajmniej 1 pozycję.'
    );
  }

  // Starting scene
  const rawScene =
    obj.starting_scene && typeof obj.starting_scene === 'object'
      ? (obj.starting_scene as Record<string, unknown>)
      : null;

  const narration = nonEmptyString(rawScene?.narration);
  const initialTile = nonEmptyString(rawScene?.initial_tile);
  const initialMinis = cleanStringList(rawScene?.initial_minis);
  const initialThreads = cleanStringList(rawScene?.initial_threads);

  if (!narration) {
    errors.push('Wpisz opis sceny otwierającej (starting_scene.narration).');
  }
  if (!initialTile) {
    errors.push('Wybierz kafelek startowy dla sceny otwierającej.');
  } else if (tileIdSet.size > 0 && !tileIdSet.has(initialTile)) {
    errors.push(
      `Kafelek startowy "${initialTile}" nie istnieje na liście fizycznych kafelków.`
    );
  }

  for (const miniId of initialMinis) {
    if (miniIdSet.size > 0 && !miniIdSet.has(miniId)) {
      errors.push(
        `Figurka startowa "${miniId}" nie istnieje na liście fizycznych figurek.`
      );
    }
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    cartridge: {
      world_id: worldId,
      title,
      system_rules: systemRules,
      initial_chaos_factor: initialChaos,
      characters,
      physical_tiles: physicalTiles,
      physical_minis: physicalMinis,
      oracle_tables: {
        actions,
        themes,
        random_event_focus: randomEventFocus,
      },
      starting_scene: {
        narration,
        initial_tile: initialTile,
        initial_minis: Array.from(new Set(initialMinis)),
        initial_threads: initialThreads,
      },
    },
  };
}
