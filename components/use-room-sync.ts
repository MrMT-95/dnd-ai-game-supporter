'use client';

import { useCallback, useEffect, useState } from 'react';
import { TRANSLATIONS, type Locale } from '@/lib/i18n/translations';
import type {
  CartridgeCharacter,
  FateOutcome,
  MessageRow,
  PhysicalMini,
  PhysicalTile,
  PlayerRow,
  RequestedRoll,
  RoomRow,
  SceneCheckOutcome,
  StoredPlayerSession,
  WorldCartridge,
} from '@/types/game';

export interface RoomSnapshot {
  room: RoomRow;
  players: PlayerRow[];
  messages: MessageRow[];
  cartridge: WorldCartridge;
}

export function normalizeRoomCode(code: string): string {
  return code.trim().toUpperCase();
}

export function getSessionKey(code: string): string {
  return `hybrid-gm-session:${normalizeRoomCode(code)}`;
}

export function readStoredSession(code: string): StoredPlayerSession | null {
  try {
    const raw = window.localStorage.getItem(getSessionKey(code));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPlayerSession>;
    if (
      typeof parsed.roomCode === 'string' &&
      typeof parsed.roomId === 'string' &&
      typeof parsed.playerId === 'string' &&
      typeof parsed.characterId === 'string' &&
      typeof parsed.playerName === 'string'
    ) {
      return parsed as StoredPlayerSession;
    }
    return null;
  } catch {
    return null;
  }
}

export function writeStoredSession(session: StoredPlayerSession): void {
  try {
    window.localStorage.setItem(
      getSessionKey(session.roomCode),
      JSON.stringify(session),
    );
  } catch {
    // Storage may be unavailable in private browsing or restricted embeds.
  }
}

export function resolveTile(
  cartridge: WorldCartridge | null,
  tileId: string | null | undefined,
): PhysicalTile | null {
  if (!cartridge || !tileId) return null;
  return cartridge.physical_tiles.find((tile) => tile.id === tileId) ?? null;
}

export function resolveMini(
  cartridge: WorldCartridge | null,
  miniId: string,
): PhysicalMini | null {
  if (!cartridge) return null;
  return cartridge.physical_minis.find((mini) => mini.id === miniId) ?? null;
}

export function resolveCharacter(
  cartridge: WorldCartridge | null,
  characterId: string | null | undefined,
): CartridgeCharacter | null {
  if (!cartridge || !characterId) return null;
  return cartridge.characters.find((char) => char.id === characterId) ?? null;
}

export function hasRequestedRoll(roll: RequestedRoll | null | undefined): boolean {
  if (!roll) return false;
  return Boolean(roll.target_player || roll.skill);
}

export function formatRequestedRoll(
  roll: RequestedRoll,
  locale: Locale = 'pl',
): string {
  const t = TRANSLATIONS[locale];
  const target = roll.target_player ?? t.oracle.defaultTarget;
  const skill = roll.skill ?? t.oracle.defaultSkill;
  const dieLabel = roll.dice
    ? `${t.common.diePrefix}${roll.dice.slice(1)}`
    : null;
  const details: string[] = [];
  if (dieLabel) details.push(dieLabel);
  if (typeof roll.dc === 'number') details.push(`${t.common.dcShort} ${roll.dc}`);
  const suffix = details.length > 0 ? ` (${details.join(', ')})` : '';
  return `${target} — ${skill}${suffix}`;
}

export function formatFateOutcome(
  outcome: FateOutcome,
  locale: Locale = 'pl',
): string {
  const t = TRANSLATIONS[locale].oracle;
  switch (outcome) {
    case 'EXCEPTIONAL_YES':
      return t.exceptionalYes;
    case 'YES':
      return t.yes;
    case 'NO':
      return t.no;
    case 'EXCEPTIONAL_NO':
      return t.exceptionalNo;
  }
}

export function formatSceneCheckOutcome(
  outcome: SceneCheckOutcome,
  locale: Locale = 'pl',
): string {
  const t = TRANSLATIONS[locale].oracle;
  switch (outcome) {
    case 'NORMAL':
      return t.sceneNormal;
    case 'ALTERED':
      return t.sceneAltered;
    case 'INTERRUPT':
      return t.sceneInterrupt;
  }
}

export function getOpeningSuggestions(locale: Locale = 'pl'): string[] {
  if (locale === 'en') {
    return [
      'Inspect the clue closely and look for hidden signs or magic.',
      'Quietly check the hallway to see what made the sound.',
      'Discuss a quick plan with the party and prepare a defensive spell.',
    ];
  }
  return [
    'Przyjrzyj się uważnie znalezionemu śladowi i sprawdź, czy nie kryje magii.',
    'Podkradnij się ostrożnie do wyjścia i nasłuchuj, co dzieje się za drzwiami.',
    'Naradź się szybko z drużyną i przygotuj zaklęcie lub eliksir przed ruszeniem dalej.',
  ];
}

export function getSuggestedActions(
  latestGmMessage: MessageRow | null,
  turnCount: number,
  locale: Locale = 'pl',
): string[] {
  const fromMessage = latestGmMessage?.oracle_meta?.suggested_actions;
  if (Array.isArray(fromMessage) && fromMessage.length > 0) {
    return fromMessage.slice(0, 3);
  }
  if (turnCount === 0) {
    return getOpeningSuggestions(locale);
  }
  return [];
}

export function buildSpeechText(
  narration: string,
  suggestions: string[],
  locale: Locale = 'pl',
): string {
  const trimmed = narration.trim();
  if (!trimmed || suggestions.length === 0) return trimmed;

  const t = TRANSLATIONS[locale];
  const ordinals =
    locale === 'en'
      ? ['First', 'Second', 'Third']
      : ['Po pierwsze', 'Po drugie', 'Po trzecie'];

  const spokenList = suggestions
    .slice(0, 3)
    .map((item, idx) => {
      const clean = item.replace(/[.!?]+$/, '');
      return `${ordinals[idx] ?? `${idx + 1}.`}: ${clean}.`;
    })
    .join(' ');

  return `${trimmed}\n\n${t.table.ttsSuggestionsIntro} ${spokenList}`;
}

export function sortMessages(messages: MessageRow[]): MessageRow[] {
  return [...messages].sort((a, b) => {
    if (a.turn_number !== b.turn_number) {
      return a.turn_number - b.turn_number;
    }
    const timeDiff =
      new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    if (timeDiff !== 0) return timeDiff;
    if (a.sender_type !== b.sender_type) {
      if (a.sender_type === 'PLAYER') return -1;
      if (b.sender_type === 'PLAYER') return 1;
    }
    return a.id.localeCompare(b.id);
  });
}

async function requestRoomSnapshot(code: string): Promise<RoomSnapshot> {
  if (!code) {
    throw new Error('Nieprawidłowy kod pokoju.');
  }
  const res = await fetch(`/api/rooms?code=${encodeURIComponent(code)}`, {
    cache: 'no-store',
  });
  const data = (await res.json()) as Partial<RoomSnapshot> & {
    error?: string;
  };
  if (!res.ok || !data.room || !data.cartridge) {
    throw new Error(data.error ?? 'Nie znaleziono pokoju o tym kodzie.');
  }
  return {
    room: data.room,
    players: Array.isArray(data.players) ? data.players : [],
    messages: Array.isArray(data.messages) ? sortMessages(data.messages) : [],
    cartridge: data.cartridge,
  };
}

export function useRoomSync(rawCode: string) {
  const code = normalizeRoomCode(rawCode);
  const [room, setRoom] = useState<RoomRow | null>(null);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [cartridge, setCartridge] = useState<WorldCartridge | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connectedRoomId, setConnectedRoomId] = useState<string | null>(null);

  const fetchRoom = useCallback(async () => {
    try {
      const snapshot = await requestRoomSnapshot(code);
      setRoom(snapshot.room);
      setPlayers(snapshot.players);
      setMessages(snapshot.messages);
      setCartridge(snapshot.cartridge);
      setError(null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Nie udało się pobrać stanu pokoju.',
      );
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    let active = true;
    requestRoomSnapshot(code)
      .then((snapshot) => {
        if (!active) return;
        setRoom(snapshot.room);
        setPlayers(snapshot.players);
        setMessages(snapshot.messages);
        setCartridge(snapshot.cartridge);
        setError(null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Nie udało się pobrać stanu pokoju.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  const roomId = room?.id ?? null;
  const realtimeConnected = roomId !== null && connectedRoomId === roomId;

  useEffect(() => {
    if (!roomId || realtimeConnected) return;

    // Poll while Realtime is disconnected or browser client is unconfigured.
    const interval = window.setInterval(() => {
      void fetchRoom();
    }, 4000);
    return () => window.clearInterval(interval);
  }, [roomId, realtimeConnected, fetchRoom]);

  useEffect(() => {
    if (!roomId || !code || typeof EventSource === 'undefined') return;

    const source = new EventSource(
      `/api/rooms/${encodeURIComponent(code)}/events`,
    );

    source.addEventListener('connected', () => {
      setConnectedRoomId(roomId);
      void fetchRoom();
    });

    source.addEventListener('update', () => {
      void fetchRoom();
    });

    source.onerror = () => {
      setConnectedRoomId(null);
    };

    return () => {
      source.close();
    };
  }, [roomId, code, fetchRoom]);

  return {
    code,
    room,
    players,
    messages,
    cartridge,
    loading,
    error,
    realtimeConnected: Boolean(roomId && connectedRoomId === roomId),
    refresh: fetchRoom,
    setRoom,
    setPlayers,
    setMessages,
  };
}
