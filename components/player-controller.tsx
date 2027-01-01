'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Backpack,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Dices,
  Flame,
  Heart,
  Home,
  Lightbulb,
  Loader2,
  MapPin,
  Minus,
  Monitor,
  Plus,
  Send,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Undo2,
  Users,
} from 'lucide-react';
import { CharacterJoinForm } from '@/components/character-join-form';
import { useLanguage } from '@/components/language-provider';
import { LanguageSwitcher } from '@/components/language-switcher';
import {
  formatFateOutcome,
  formatRequestedRoll,
  formatSceneCheckOutcome,
  getSessionKey,
  getSuggestedActions,
  hasRequestedRoll,
  resolveCharacter,
  resolveMini,
  resolveTile,
  sortMessages,
  useRoomSync,
} from '@/components/use-room-sync';
import type {
  DiceType,
  MessageRow,
  OracleLikelihood,
  PlayerRow,
  RoomRow,
  StoredPlayerSession,
  TurnRequestPayload,
} from '@/types/game';

const DICE_OPTIONS: ReadonlyArray<{ type: DiceType; sides: number }> = [
  { type: 'd20', sides: 20 },
  { type: 'd4', sides: 4 },
  { type: 'd6', sides: 6 },
  { type: 'd8', sides: 8 },
  { type: 'd10', sides: 10 },
  { type: 'd12', sides: 12 },
  { type: 'd100', sides: 100 },
];

interface PlayerControllerProps {
  roomCode: string;
}

export function PlayerController({ roomCode }: PlayerControllerProps) {
  const { locale, t } = useLanguage();
  const likelihoodOptions: { value: OracleLikelihood; label: string }[] = [
    { value: 'unlikely', label: t.player.likelihoodUnlikely },
    { value: 'even', label: t.player.likelihoodEven },
    { value: 'likely', label: t.player.likelihoodLikely },
  ];
  const {
    code,
    room,
    players,
    messages,
    cartridge,
    loading,
    error,
    refresh,
    setRoom,
    setPlayers,
    setMessages,
  } = useRoomSync(roomCode);

  const [joinedSession, setJoinedSession] =
    useState<StoredPlayerSession | null>(null);

  const isClient = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  const storedSessionRaw = useSyncExternalStore(
    (onStoreChange) => {
      window.addEventListener('storage', onStoreChange);
      return () => window.removeEventListener('storage', onStoreChange);
    },
    () => {
      try {
        return window.localStorage.getItem(getSessionKey(code));
      } catch {
        return null;
      }
    },
    () => null,
  );

  const session: StoredPlayerSession | null = useMemo(() => {
    if (joinedSession) return joinedSession;
    if (!storedSessionRaw) return null;
    try {
      const parsed = JSON.parse(storedSessionRaw) as Partial<StoredPlayerSession>;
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
  }, [joinedSession, storedSessionRaw]);

  // Action composer state
  const [actionText, setActionText] = useState('');
  const [diceType, setDiceType] = useState<DiceType>('d20');
  const [diceRollInput, setDiceRollInput] = useState('');
  const [askOracle, setAskOracle] = useState(false);
  const [oracleLikelihood, setOracleLikelihood] =
    useState<OracleLikelihood>('even');
  const [requestNewScene, setRequestNewScene] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // HP & Undo state
  const [hpSaving, setHpSaving] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(true);
  const [showCharacterSheet, setShowCharacterSheet] = useState(false);
  const [queuing, setQueuing] = useState(false);

  // Monster turn physical roll state
  const [monsterTargetId, setMonsterTargetId] = useState('');
  const [monsterAttackInput, setMonsterAttackInput] = useState('');
  const [monsterDamageDice, setMonsterDamageDice] = useState<DiceType>('d6');
  const [monsterDamageInput, setMonsterDamageInput] = useState('');
  const [stuckLockTurn, setStuckLockTurn] = useState<number | null>(null);

  const feedEndRef = useRef<HTMLDivElement>(null);

  // Offer a manual unlock hatch if is_processing stays stuck past the 45s AI timeout.
  useEffect(() => {
    if (!room?.is_processing) return;
    const lockedTurn = room.turn_count;
    const timer = window.setTimeout(() => setStuckLockTurn(lockedTurn), 50_000);
    return () => window.clearTimeout(timer);
  }, [room?.is_processing, room?.turn_count]);

  const stuckLock = Boolean(
    room?.is_processing && stuckLockTurn === room.turn_count,
  );

  useEffect(() => {
    if (!confirmUndo) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setConfirmUndo(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmUndo]);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const activePlayer: PlayerRow | null = useMemo(() => {
    if (!session) return null;
    return players.find((p) => p.id === session.playerId) ?? null;
  }, [players, session]);

  const activeCharacter = useMemo(
    () => resolveCharacter(cartridge, activePlayer?.character_id ?? session?.characterId),
    [cartridge, activePlayer, session],
  );

  const latestGmMessage: MessageRow | null = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].sender_type === 'GM') return messages[i];
    }
    return null;
  }, [messages]);

  const isAdventureComplete = Boolean(room?.world_state.is_adventure_complete);
  const combat = room?.world_state.combat ?? null;
  const activeCombatant =
    combat?.active && combat.order[combat.active_index]
      ? combat.order[combat.active_index]
      : null;
  const isMonsterTurn = Boolean(
    !isAdventureComplete && activeCombatant?.kind === 'enemy'
  );
  const pendingActions = room?.world_state.pending_actions ?? [];
  const myPendingAction = activePlayer
    ? pendingActions.find((item) => item.playerId === activePlayer.id) ?? null
    : null;
  const myInventory = activePlayer
    ? room?.world_state.player_inventory?.[activePlayer.character_id] ?? []
    : [];

  const suggestedActions = useMemo(
    () =>
      isAdventureComplete
        ? []
        : getSuggestedActions(latestGmMessage, room?.turn_count ?? 0, locale),
    [isAdventureComplete, latestGmMessage, room?.turn_count, locale],
  );

  const activeRequestedRoll =
    latestGmMessage && hasRequestedRoll(latestGmMessage.requested_roll)
      ? latestGmMessage.requested_roll
      : null;

  const isBusy = Boolean(room?.is_processing) || submitting;

  async function handleHpChange(delta: number) {
    if (!activePlayer || hpSaving) return;
    const nextHp = Math.max(
      0,
      Math.min(activePlayer.max_hp, activePlayer.current_hp + delta),
    );
    if (nextHp === activePlayer.current_hp) return;

    const previousHp = activePlayer.current_hp;
    setHpSaving(true);
    setActionError(null);

    // Optimistic update
    setPlayers((prev) =>
      prev.map((p) =>
        p.id === activePlayer.id ? { ...p, current_hp: nextHp } : p,
      ),
    );

    try {
      const res = await fetch('/api/players', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          playerId: activePlayer.id,
          currentHp: nextHp,
        }),
      });
      const data = (await res.json()) as {
        player?: PlayerRow;
        error?: string;
      };
      if (!res.ok || !data.player) {
        throw new Error(data.error ?? 'Nie udało się zapisać PW.');
      }
      setPlayers((prev) =>
        prev.map((p) => (p.id === data.player!.id ? data.player! : p)),
      );
    } catch (err) {
      // Revert optimistic update on failure
      setPlayers((prev) =>
        prev.map((p) =>
          p.id === activePlayer.id ? { ...p, current_hp: previousHp } : p,
        ),
      );
      setActionError(
        err instanceof Error ? err.message : 'Błąd aktualizacji PW.',
      );
    } finally {
      setHpSaving(false);
    }
  }

  async function handleUndo() {
    if (!room || undoing || isBusy) return;
    setUndoing(true);
    setActionError(null);
    try {
      const res = await fetch('/api/undo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: room.id }),
      });
      const data = (await res.json()) as { room?: RoomRow; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? 'Nie udało się cofnąć ostatniej tury.');
      }
      if (data.room) setRoom(data.room);
      setConfirmUndo(false);
      await refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Błąd cofania ostatniej tury.',
      );
    } finally {
      setUndoing(false);
    }
  }

  async function handleForceUnlock() {
    if (!room || undoing) return;
    setUndoing(true);
    setActionError(null);
    try {
      const res = await fetch('/api/undo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: room.id, unlockOnly: true }),
      });
      const data = (await res.json()) as { room?: RoomRow; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? 'Nie udało się odblokować pokoju.');
      }
      if (data.room) setRoom(data.room);
      setStuckLockTurn(null);
      await refresh();
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Błąd odblokowania pokoju.',
      );
    } finally {
      setUndoing(false);
    }
  }

  async function handleQueueAction() {
    if (!room || !activePlayer || isBusy || queuing) return;
    const trimmedAction = actionText.trim();
    if (!trimmedAction) {
      setActionError(t.player.errorEmptyAction);
      return;
    }

    const maxSides =
      DICE_OPTIONS.find((opt) => opt.type === diceType)?.sides ?? 20;
    let parsedDice: number | null = null;
    if (diceRollInput.trim() !== '') {
      const numeric = Number(diceRollInput);
      if (!Number.isInteger(numeric) || numeric < 1 || numeric > maxSides) {
        setActionError(
          locale === 'en'
            ? `The ${diceType} roll must be a whole number from 1 to ${maxSides}.`
            : `Wynik rzutu k${maxSides} musi być liczbą całkowitą od 1 do ${maxSides}.`,
        );
        return;
      }
      parsedDice = numeric;
    }

    setQueuing(true);
    setActionError(null);
    try {
      const res = await fetch('/api/party-actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'queue',
          roomId: room.id,
          playerId: activePlayer.id,
          actionText: trimmedAction,
          diceRoll: parsedDice,
          diceType: parsedDice !== null ? diceType : null,
          askOracleLikelihood: askOracle ? oracleLikelihood : null,
          requestNewScene,
        }),
      });
      const data = (await res.json()) as { room?: RoomRow; error?: string };
      if (!res.ok || !data.room) {
        throw new Error(data.error ?? 'Nie udało się zapisać deklaracji.');
      }
      setRoom(data.room);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Błąd dodawania do rundy.',
      );
    } finally {
      setQueuing(false);
    }
  }

  async function handleRemoveMyQueuedAction() {
    if (!room || !activePlayer || queuing) return;
    setQueuing(true);
    setActionError(null);
    try {
      const res = await fetch('/api/party-actions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'remove',
          roomId: room.id,
          playerId: activePlayer.id,
        }),
      });
      const data = (await res.json()) as { room?: RoomRow; error?: string };
      if (res.ok && data.room) setRoom(data.room);
    } finally {
      setQueuing(false);
    }
  }

  async function handleResolveMonsterTurn(
    event: React.FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();
    if (!room || !activePlayer || !activeCombatant || isBusy) return;

    const effectiveTargetId =
      monsterTargetId ||
      players.find((p) => p.current_hp > 0)?.id ||
      players[0]?.id ||
      '';

    if (!effectiveTargetId) {
      setActionError(
        locale === 'en'
          ? 'Select a target player for the monster attack.'
          : 'Wybierz cel ataku przeciwnika.',
      );
      return;
    }

    const attackNum = Number(monsterAttackInput);
    if (!Number.isInteger(attackNum) || attackNum < 1 || attackNum > 20) {
      setActionError(
        locale === 'en'
          ? 'Enter the monster physical d20 attack roll (1 to 20).'
          : 'Wpisz wynik fizycznego rzutu k20 za atak potwora (1 do 20).',
      );
      return;
    }

    let parsedDmg: number | null = null;
    if (monsterDamageInput.trim() !== '') {
      const maxDmg =
        DICE_OPTIONS.find((opt) => opt.type === monsterDamageDice)?.sides ?? 6;
      const dmgNum = Number(monsterDamageInput);
      if (!Number.isInteger(dmgNum) || dmgNum < 1 || dmgNum > maxDmg) {
        setActionError(
          locale === 'en'
            ? `Damage roll must be between 1 and ${maxDmg}.`
            : `Rzut obrażeń musi być między 1 a ${maxDmg}.`,
        );
        return;
      }
      parsedDmg = dmgNum;
    }

    setSubmitting(true);
    setActionError(null);
    try {
      const res = await fetch('/api/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId: room.id,
          playerId: activePlayer.id,
          actionText: '',
          language: locale,
          monsterAttack: {
            enemyId: activeCombatant.id,
            targetPlayerId: effectiveTargetId,
            attackRoll: attackNum,
            damageRoll: parsedDmg,
            damageDice: parsedDmg !== null ? monsterDamageDice : null,
          },
        }),
      });
      const data = (await res.json()) as {
        room?: RoomRow;
        players?: PlayerRow[];
        playerMessage?: MessageRow;
        gmMessage?: MessageRow;
        error?: string;
      };
      if (!res.ok || !data.room) {
        throw new Error(data.error ?? 'Nie udało się rozstrzygnąć ataku potwora.');
      }
      setRoom(data.room);
      if (Array.isArray(data.players)) setPlayers(data.players);
      setMessages((prev) => {
        const additions = [data.playerMessage, data.gmMessage].filter(
          (m): m is MessageRow => Boolean(m),
        );
        const map = new Map(prev.map((m) => [m.id, m]));
        for (const msg of additions) map.set(msg.id, msg);
        return sortMessages(Array.from(map.values()));
      });
      setMonsterAttackInput('');
      setMonsterDamageInput('');
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Błąd połączenia z Mistrzem Gry.',
      );
      await refresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmitTurn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!room || !activePlayer || isBusy) return;

    const trimmedAction = actionText.trim();
    const shouldResolveQueue = !combat?.active && pendingActions.length > 0;
    if (!trimmedAction && !shouldResolveQueue) {
      setActionError(t.player.errorEmptyAction);
      return;
    }

    const maxSides =
      DICE_OPTIONS.find((opt) => opt.type === diceType)?.sides ?? 20;
    let parsedDice: number | null = null;
    if (diceRollInput.trim() !== '') {
      const numeric = Number(diceRollInput);
      if (!Number.isInteger(numeric) || numeric < 1 || numeric > maxSides) {
        setActionError(
          locale === 'en'
            ? `The ${diceType} roll must be a whole number from 1 to ${maxSides}.`
            : `Wynik rzutu k${maxSides} musi być liczbą całkowitą od 1 do ${maxSides}.`,
        );
        return;
      }
      parsedDice = numeric;
    }

    setSubmitting(true);
    setActionError(null);

    const payload: TurnRequestPayload = {
      roomId: room.id,
      playerId: activePlayer.id,
      actionText: trimmedAction,
      diceRoll: parsedDice,
      diceType: parsedDice !== null ? diceType : null,
      askOracleLikelihood: askOracle ? oracleLikelihood : null,
      requestNewScene,
      language: locale,
      resolvePartyQueue: shouldResolveQueue,
    };

    try {
      const res = await fetch('/api/turn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        room?: RoomRow;
        players?: PlayerRow[];
        playerMessage?: MessageRow;
        gmMessage?: MessageRow;
        error?: string;
      };
      if (!res.ok || !data.room) {
        throw new Error(data.error ?? 'Nie udało się przetworzyć tury.');
      }

      setRoom(data.room);
      if (Array.isArray(data.players)) setPlayers(data.players);
      setMessages((prev) => {
        const additions = [data.playerMessage, data.gmMessage].filter(
          (m): m is MessageRow => Boolean(m),
        );
        const map = new Map(prev.map((m) => [m.id, m]));
        for (const msg of additions) {
          map.set(msg.id, msg);
        }
        return sortMessages(Array.from(map.values()));
      });

      setActionText('');
      setDiceRollInput('');
      setAskOracle(false);
      setRequestNewScene(false);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : 'Błąd połączenia z Mistrzem Gry.',
      );
      await refresh();
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <main className="max-w-xl mx-auto min-h-dvh flex flex-col items-center justify-center gap-3 px-4 text-center">
        <Loader2 className="size-7 animate-spin text-gold" aria-hidden="true" />
        <p className="font-display text-lg text-parchment">
          {t.player.connecting(code)}
        </p>
      </main>
    );
  }

  if (error || !room || !cartridge) {
    return (
      <main className="max-w-xl mx-auto min-h-dvh flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="grimoire-panel rounded-2xl p-6 space-y-4 w-full">
          <AlertTriangle
            className="mx-auto size-8 text-crimson"
            aria-hidden="true"
          />
          <h1 className="font-display text-xl font-semibold text-parchment">
            {t.player.notFoundTitle}
          </h1>
          <p className="text-sm text-muted">
            {error ?? t.player.notFoundFallback}
          </p>
          <Link
            href="/"
            className="min-h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-void hover:bg-gold-hover transition-colors"
          >
            <Home className="size-4" aria-hidden="true" />
            {t.common.backToLobby}
          </Link>
        </div>
      </main>
    );
  }

  // Inline quick character selector if no valid session in localStorage
  if (isClient && (!session || !activePlayer)) {
    return (
      <main className="max-w-xl mx-auto min-h-dvh flex flex-col justify-center px-4 py-8">
        <div className="grimoire-panel rounded-2xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs uppercase tracking-widest text-gold">
                {t.player.joinRoomTitle(room.code)}
              </p>
              <h1 className="font-display text-2xl font-bold text-parchment">
                {t.joinForm.selectCharacterAria}
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <LanguageSwitcher />
              <Link
                href={`/table/${encodeURIComponent(room.code)}`}
                className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-brass bg-elevated px-3 py-2 text-xs font-medium text-parchment hover:border-gold/50"
              >
                <Monitor className="size-3.5 text-gold" aria-hidden="true" />
                {t.player.tableLink}
              </Link>
            </div>
          </div>

          <CharacterJoinForm
            roomCode={room.code}
            cartridge={cartridge}
            existingPlayers={players}
            onJoined={(newSession, newPlayer) => {
              setJoinedSession(newSession);
              setPlayers((prev) => {
                const exists = prev.some((p) => p.id === newPlayer.id);
                return exists
                  ? prev.map((p) => (p.id === newPlayer.id ? newPlayer : p))
                  : [...prev, newPlayer];
              });
            }}
          />
        </div>
      </main>
    );
  }

  return (
    <div className="max-w-xl mx-auto min-h-dvh flex flex-col w-full">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-20 border-b border-brass bg-void/95 backdrop-blur-md px-3.5 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="font-display text-base font-bold text-parchment truncate">
              {activeCharacter?.name ?? activePlayer?.player_name ?? t.common.playerLabel}
            </h1>
            <p className="text-xs text-gold truncate">
              {activeCharacter?.archetype ?? cartridge.title}
              {activePlayer ? ` · ${activePlayer.player_name}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <LanguageSwitcher />

            <span
              className="inline-flex items-center gap-1 rounded-md bg-crimson/15 border border-crimson/40 px-2 py-1 font-mono text-xs font-semibold text-parchment"
              title={t.table.chaosFactorHeading}
            >
              <Flame className="size-3.5 text-crimson" aria-hidden="true" />
              {t.common.chaos} {room.chaos_factor}/9
            </span>

            <Link
              href={`/table/${encodeURIComponent(room.code)}`}
              className="min-h-9 inline-flex items-center gap-1 rounded-md border border-brass bg-surface px-2.5 py-1 text-xs font-medium text-parchment hover:border-gold/50 transition-colors"
              aria-label={t.lobby.openTableView}
            >
              <Monitor className="size-3.5 text-gold" aria-hidden="true" />
              <span className="hidden sm:inline">{t.player.tableLink}</span>
            </Link>
          </div>
        </div>

        {/* HP Control + Undo Row */}
        <div className="flex items-center justify-between gap-2">
          {activePlayer ? (
            <div
              className="inline-flex items-center gap-1.5 rounded-lg border border-brass bg-surface px-2 py-1"
              aria-label={t.player.hpAria}
            >
              <Heart className="size-4 text-crimson ml-1" aria-hidden="true" />
              <button
                type="button"
                onClick={() => handleHpChange(-1)}
                disabled={hpSaving || activePlayer.current_hp <= 0}
                aria-label={t.player.hpDecAria}
                className="size-8 inline-flex items-center justify-center rounded-md bg-elevated text-parchment hover:bg-crimson/25 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="size-3.5" aria-hidden="true" />
              </button>
              <span className="min-w-14 text-center font-mono text-sm font-semibold text-parchment">
                {activePlayer.current_hp}/{activePlayer.max_hp}
              </span>
              <button
                type="button"
                onClick={() => handleHpChange(1)}
                disabled={
                  hpSaving || activePlayer.current_hp >= activePlayer.max_hp
                }
                aria-label={t.player.hpIncAria}
                className="size-8 inline-flex items-center justify-center rounded-md bg-elevated text-parchment hover:bg-emerald/25 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="size-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <span />
          )}

          {/* Two-step safe Undo */}
          {confirmUndo ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleUndo}
                disabled={undoing || isBusy}
                className="min-h-9 rounded-md bg-crimson px-2.5 py-1 text-xs font-semibold text-parchment hover:bg-crimson/85 disabled:opacity-50 cursor-pointer"
              >
                {undoing ? t.player.undoing : t.player.undoConfirm}
              </button>
              <button
                type="button"
                onClick={() => setConfirmUndo(false)}
                disabled={undoing}
                className="min-h-9 rounded-md border border-brass bg-surface px-2.5 py-1 text-xs text-muted hover:text-parchment cursor-pointer"
              >
                {t.common.cancel}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmUndo(true)}
              disabled={isBusy || room.turn_count === 0}
              className="min-h-9 inline-flex items-center gap-1.5 rounded-md border border-brass bg-surface px-2.5 py-1 text-xs font-medium text-muted hover:text-parchment hover:border-gold/50 disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="size-3.5" aria-hidden="true" />
              {t.player.undoBtn}
            </button>
          )}
        </div>

        {/* Collapsible Character Skills & Acquired Inventory Drawer */}
        {activeCharacter ? (
          <div className="pt-0.5">
            <button
              type="button"
              onClick={() => setShowCharacterSheet((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 rounded-lg border border-brass bg-surface/80 px-3 py-1.5 text-xs font-medium text-parchment hover:border-gold/50 transition-colors cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Backpack className="size-3.5 text-gold" aria-hidden="true" />
                {locale === 'en'
                  ? `My Sheet: Skills (${activeCharacter.skills.length}) & Gear (${myInventory.length})`
                  : `Moja karta: Skille (${activeCharacter.skills.length}) i Ekwipunek (${myInventory.length})`}
              </span>
              {showCharacterSheet ? (
                <ChevronUp className="size-3.5 text-muted" aria-hidden="true" />
              ) : (
                <ChevronDown className="size-3.5 text-muted" aria-hidden="true" />
              )}
            </button>

            {showCharacterSheet ? (
              <div className="mt-2 rounded-lg border border-brass bg-surface/95 p-3 space-y-2.5 text-xs">
                <div className="space-y-1">
                  <p className="font-semibold text-gold uppercase tracking-wider text-[11px]">
                    {locale === 'en'
                      ? 'Card Skills (tap to insert)'
                      : 'Umiejętności z karty (kliknij, aby wstawić)'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeCharacter.skills.map((skill) => (
                      <button
                        key={skill}
                        type="button"
                        onClick={() =>
                          setActionText((prev) =>
                            prev.trim() ? `${prev.trim()} (${skill})` : `Używam ${skill}: `,
                          )
                        }
                        className="rounded-md border border-brass bg-elevated px-2 py-1 text-parchment hover:border-gold/60 cursor-pointer"
                      >
                        {skill}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1 border-t border-brass/70 pt-2">
                  <p className="font-semibold text-emerald uppercase tracking-wider text-[11px]">
                    {locale === 'en'
                      ? 'Acquired Items & Spells'
                      : 'Zdobyte przedmioty i zaklęcia'}
                  </p>
                  {myInventory.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {myInventory.map((item, idx) => (
                        <button
                          key={`${item}-${idx}`}
                          type="button"
                          onClick={() =>
                            setActionText((prev) =>
                              prev.trim() ? `${prev.trim()} [${item}]` : `Używam ${item}: `,
                            )
                          }
                          className="rounded-md border border-emerald/40 bg-emerald/15 px-2 py-1 text-parchment hover:border-emerald cursor-pointer"
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="text-muted">
                      {locale === 'en'
                        ? 'Nothing acquired yet — explore to find items or learn spells.'
                        : 'Brak dodatkowych zdobyczy — eksploruj świat, aby zdobyć przedmioty lub zaklęcia.'}
                    </p>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Compact Combat Initiative Strip */}
        {combat?.active && combat.order.length > 0 && !isAdventureComplete ? (
          <div className="rounded-lg border border-crimson/55 bg-crimson/10 px-2.5 py-2 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider">
              <span className="inline-flex items-center gap-1 text-crimson">
                <Swords className="size-3.5" aria-hidden="true" />
                {locale === 'en'
                  ? `Combat · Round ${combat.round}`
                  : `Walka · Runda ${combat.round}`}
              </span>
              {activeCombatant ? (
                <span className="text-gold truncate">
                  {locale === 'en' ? 'Turn:' : 'Ruch:'} {activeCombatant.name}
                </span>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-1">
              {combat.order.map((entry, idx) => {
                const isCurrent = idx === combat.active_index;
                return (
                  <span
                    key={`${entry.kind}-${entry.id}`}
                    className={`rounded px-1.5 py-0.5 text-[11px] font-mono border ${
                      isCurrent
                        ? entry.kind === 'enemy'
                          ? 'border-crimson bg-crimson/30 text-parchment font-bold'
                          : 'border-gold bg-gold/25 text-parchment font-bold'
                        : 'border-brass bg-void/70 text-muted'
                    }`}
                  >
                    {entry.initiative} {entry.name}
                  </span>
                );
              })}
            </div>
          </div>
        ) : null}
      </header>

      {/* Active Requested Roll Banner */}
      {activeRequestedRoll ? (
        <div
          role="status"
          aria-live="polite"
          className="mx-3.5 mt-3 rounded-xl border border-gold/60 bg-gold/15 px-4 py-3 flex items-center gap-3"
        >
          <Dices className="size-5 shrink-0 text-gold" aria-hidden="true" />
          <p className="text-sm font-semibold text-parchment">
            <span className="text-gold">{t.player.gmAsksPrefix}</span>
            {formatRequestedRoll(activeRequestedRoll, locale)}
          </p>
        </div>
      ) : null}

      {/* Scrollable Compact Narrative Feed */}
      <main className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3">
        {messages.length === 0 ? (
          <div className="grimoire-panel rounded-xl p-5 text-center text-sm text-muted">
            {t.player.waitingFirstScene}
          </div>
        ) : (
          messages.map((msg) => {
            const isGm = msg.sender_type === 'GM';
            const isSystem = msg.sender_type === 'SYSTEM';
            const tile = resolveTile(cartridge, msg.table_setup?.tile_to_place);
            const hasSetupHint = Boolean(
              msg.table_setup &&
                (msg.table_setup.tile_to_place ||
                  msg.table_setup.spawn_minis.length > 0 ||
                  msg.table_setup.remove_minis.length > 0 ||
                  msg.table_setup.layout_hint),
            );

            return (
              <article
                key={msg.id}
                className={`rounded-xl p-3.5 text-sm leading-relaxed ${
                  isGm
                    ? 'grimoire-panel-featured text-parchment'
                    : isSystem
                      ? 'border border-brass/70 bg-void/70 text-muted'
                      : 'border border-brass bg-elevated/80 text-parchment ml-4'
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      isGm
                        ? 'font-display text-gold tracking-wide'
                        : isSystem
                          ? 'uppercase tracking-wider text-muted'
                          : 'text-emerald'
                    }`}
                  >
                    {isGm ? t.common.gmName : msg.sender_name}
                  </span>
                  <span className="font-mono text-[0.7rem] text-muted">
                    {t.common.turn} {msg.turn_number}
                  </span>
                </div>

                <p className="whitespace-pre-line">{msg.content}</p>

                {/* Oracle Meta Badge */}
                {msg.oracle_meta &&
                (msg.oracle_meta.fate ||
                  msg.oracle_meta.sceneCheck ||
                  msg.oracle_meta.inspiration) ? (
                  <div className="mt-2.5 flex flex-wrap gap-1.5 border-t border-brass/70 pt-2 text-xs">
                    {msg.oracle_meta.fate ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-gold/15 border border-gold/35 px-2 py-0.5 text-gold font-mono">
                        <Sparkles className="size-3" aria-hidden="true" />
                        {t.table.oraclePrefix}: {formatFateOutcome(msg.oracle_meta.fate.outcome, locale)} ({t.common.diePrefix}100: {msg.oracle_meta.fate.roll})
                      </span>
                    ) : null}
                    {msg.oracle_meta.sceneCheck ? (
                      <span className="inline-flex items-center gap-1 rounded-md bg-crimson/15 border border-crimson/35 px-2 py-0.5 text-parchment font-mono">
                        <Compass className="size-3 text-crimson" aria-hidden="true" />
                        {formatSceneCheckOutcome(msg.oracle_meta.sceneCheck.outcome, locale)} ({t.common.diePrefix}10: {msg.oracle_meta.sceneCheck.roll})
                      </span>
                    ) : null}
                    {msg.oracle_meta.inspiration ? (
                      <span className="rounded-md bg-void/70 border border-brass px-2 py-0.5 text-muted">
                        {t.table.inspirationPrefix}: {msg.oracle_meta.inspiration.action} +{' '}
                        {msg.oracle_meta.inspiration.theme}
                      </span>
                    ) : null}
                  </div>
                ) : null}

                {/* Compact Physical Table Setup Hint */}
                {hasSetupHint && msg.table_setup ? (
                  <div className="mt-2.5 rounded-lg border border-brass bg-void/70 p-2.5 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <MapPin
                        className="size-3.5 text-gold shrink-0"
                        aria-hidden="true"
                      />
                      <span className="font-semibold text-gold">{t.player.tablePrefix}</span>
                      {msg.table_setup.tile_to_place ? (
                        <span className="rounded bg-surface border border-gold/30 px-1.5 py-0.5 text-parchment">
                          {tile ? `${tile.name} (${tile.id})` : msg.table_setup.tile_to_place}
                        </span>
                      ) : null}
                      {msg.table_setup.spawn_minis.map((id) => {
                        const mini = resolveMini(cartridge, id);
                        return (
                          <span
                            key={`spawn-${id}`}
                            className="rounded bg-emerald/15 border border-emerald/40 px-1.5 py-0.5 text-emerald"
                          >
                            + {mini ? `${mini.name} (${mini.id})` : id}
                          </span>
                        );
                      })}
                      {msg.table_setup.remove_minis.map((id) => {
                        const mini = resolveMini(cartridge, id);
                        return (
                          <span
                            key={`remove-${id}`}
                            className="rounded bg-crimson/15 border border-crimson/40 px-1.5 py-0.5 text-crimson"
                          >
                            − {mini ? `${mini.name} (${mini.id})` : id}
                          </span>
                        );
                      })}
                    </div>
                    {msg.table_setup.layout_hint ? (
                      <p className="text-muted">{msg.table_setup.layout_hint}</p>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })
        )}

        {isBusy ? (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-surface/90 px-4 py-3 text-sm text-gold"
          >
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            {t.player.gmThinking}
          </div>
        ) : null}

        <div ref={feedEndRef} />
      </main>

      {/* Sticky Bottom Action Input Bar */}
      <footer className="sticky bottom-0 z-20 border-t border-brass bg-void/95 backdrop-blur-md px-3.5 py-3">
        {isAdventureComplete ? (
          <div className="rounded-xl border border-gold/60 bg-gold/15 p-4 text-center space-y-3">
            <div className="inline-flex items-center gap-2 font-display text-base font-bold text-gold">
              <Trophy className="size-5" aria-hidden="true" />
              {locale === 'en' ? 'Adventure Complete!' : 'Koniec Przygody!'}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Link
                href="/"
                className="min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-void hover:bg-gold-hover"
              >
                <Home className="size-4" aria-hidden="true" />
                {t.common.backToLobby}
              </Link>
            </div>
          </div>
        ) : isMonsterTurn && activeCombatant ? (
          <form onSubmit={handleResolveMonsterTurn} className="space-y-2.5">
            {actionError ? (
              <p
                role="alert"
                className="rounded-lg border border-crimson/50 bg-crimson/15 px-3 py-2 text-xs text-parchment"
              >
                {actionError}
              </p>
            ) : null}

            <div className="rounded-xl border border-crimson/60 bg-crimson/15 p-3 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-parchment">
                <Skull className="size-4 text-crimson shrink-0" aria-hidden="true" />
                <span>
                  {locale === 'en'
                    ? `Monster Turn: ${activeCombatant.name} — Roll physical dice!`
                    : `Tura potwora: ${activeCombatant.name} — Rzuć kością za wroga!`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <label className="space-y-1 text-xs text-muted">
                  <span>{locale === 'en' ? 'Target hero' : 'Cel ataku'}</span>
                  <select
                    value={
                      monsterTargetId ||
                      players.find((p) => p.current_hp > 0)?.id ||
                      players[0]?.id ||
                      ''
                    }
                    onChange={(e) => setMonsterTargetId(e.target.value)}
                    disabled={isBusy}
                    className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-2.5 py-1.5 text-sm text-parchment focus:border-gold focus:outline-none"
                  >
                    {players.map((p) => {
                      const ch = resolveCharacter(cartridge, p.character_id);
                      return (
                        <option key={p.id} value={p.id}>
                          {ch?.name ?? p.player_name} ({t.common.acShort} {ch?.ac ?? 12}, {p.current_hp}/{p.max_hp})
                        </option>
                      );
                    })}
                  </select>
                </label>

                <label className="space-y-1 text-xs text-muted">
                  <span>
                    {locale === 'en' ? 'Attack roll (d20)' : 'Rzut ataku (k20)'}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={20}
                    required
                    value={monsterAttackInput}
                    onChange={(e) => setMonsterAttackInput(e.target.value)}
                    placeholder="1–20"
                    disabled={isBusy}
                    className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 font-mono text-sm text-parchment focus:border-gold focus:outline-none"
                  />
                </label>

                <div className="space-y-1 text-xs text-muted">
                  <span>
                    {locale === 'en'
                      ? 'Damage (optional)'
                      : 'Obrażenia (opcjonalnie)'}
                  </span>
                  <div className="flex gap-1.5">
                    <select
                      value={monsterDamageDice}
                      onChange={(e) =>
                        setMonsterDamageDice(e.target.value as DiceType)
                      }
                      disabled={isBusy}
                      className="min-h-10 rounded-lg bg-elevated border border-brass px-2 py-1.5 font-mono text-xs text-gold focus:border-gold focus:outline-none"
                    >
                      {(['d4', 'd6', 'd8', 'd10', 'd12'] as DiceType[]).map(
                        (d) => (
                          <option key={d} value={d}>
                            {t.common.diePrefix}
                            {d.slice(1)}
                          </option>
                        ),
                      )}
                    </select>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={12}
                      value={monsterDamageInput}
                      onChange={(e) => setMonsterDamageInput(e.target.value)}
                      placeholder="auto"
                      disabled={isBusy}
                      className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-2.5 py-1.5 font-mono text-sm text-parchment focus:border-gold focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy || !monsterAttackInput.trim()}
              className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-crimson px-5 py-3 text-base font-semibold text-parchment transition-colors hover:bg-crimson/85 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isBusy ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t.player.gmThinking}
                </>
              ) : (
                <>
                  <Swords className="size-4" aria-hidden="true" />
                  {locale === 'en'
                    ? 'Resolve Monster Attack'
                    : 'Wykonaj atak potwora'}
                </>
              )}
            </button>
          </form>
        ) : (
        <form onSubmit={handleSubmitTurn} className="space-y-2.5">
          {!combat?.active && pendingActions.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald/45 bg-emerald/10 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5 text-parchment">
                <Users className="size-3.5 text-emerald shrink-0" aria-hidden="true" />
                <span className="font-semibold text-emerald">
                  {locale === 'en' ? 'Queued:' : 'Gotowi w rundzie:'}
                </span>
                {pendingActions.map((item) => (
                  <span
                    key={item.playerId}
                    className="rounded bg-void/70 border border-emerald/35 px-1.5 py-0.5"
                  >
                    {item.characterName} ✓
                  </span>
                ))}
              </div>
              {myPendingAction ? (
                <button
                  type="button"
                  onClick={handleRemoveMyQueuedAction}
                  disabled={queuing}
                  className="text-muted hover:text-crimson underline cursor-pointer"
                >
                  {locale === 'en' ? 'Withdraw mine' : 'Wycofaj moją'}
                </button>
              ) : null}
            </div>
          ) : null}
          {stuckLock && room.is_processing ? (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-gold/45 bg-gold/10 px-3 py-2 text-xs text-parchment">
              <span>{t.player.stuckLockMsg}</span>
              <button
                type="button"
                onClick={handleForceUnlock}
                disabled={undoing}
                className="rounded-md bg-gold px-2.5 py-1 font-semibold text-void hover:bg-gold-hover transition-colors cursor-pointer"
              >
                {t.player.unlockRoomBtn}
              </button>
            </div>
          ) : null}

          {actionError ? (
            <p
              role="alert"
              className="rounded-lg border border-crimson/50 bg-crimson/15 px-3 py-2 text-xs text-parchment"
            >
              {actionError}
            </p>
          ) : null}

          {suggestedActions.length > 0 ? (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1 font-medium text-gold">
                  <Lightbulb className="size-3.5" aria-hidden="true" />
                  {t.player.suggestionsLabel}
                </span>
                <button
                  type="button"
                  onClick={() => setShowSuggestions((prev) => !prev)}
                  className="text-muted hover:text-parchment underline underline-offset-2 cursor-pointer"
                >
                  {showSuggestions
                    ? t.player.suggestionsHide
                    : t.player.suggestionsShow}
                </button>
              </div>

              {showSuggestions ? (
                <div className="flex flex-col gap-1.5">
                  {suggestedActions.map((idea, idx) => (
                    <button
                      key={`${idx}-${idea}`}
                      type="button"
                      disabled={isBusy}
                      onClick={() => setActionText(idea)}
                      className="w-full text-left rounded-lg border border-brass bg-surface/90 px-3 py-2 text-xs text-parchment/95 hover:border-gold/60 hover:bg-elevated disabled:opacity-50 transition-colors cursor-pointer"
                    >
                      <span className="mr-1.5 font-mono font-semibold text-gold">
                        {idx + 1}.
                      </span>
                      {idea}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          <label htmlFor="action-textarea" className="sr-only">
            {t.player.actionLabel}
          </label>
          <textarea
            id="action-textarea"
            rows={2}
            value={actionText}
            onChange={(e) => setActionText(e.target.value)}
            placeholder={t.player.actionPlaceholder}
            disabled={isBusy}
            className="w-full resize-none rounded-xl bg-elevated border border-brass px-3.5 py-2.5 text-base text-parchment placeholder:text-muted/70 focus:border-gold focus:outline-none disabled:opacity-60"
          />

          {/* Compact Options Row */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Physical Dice Selector + Roll Input */}
            <div className="inline-flex items-center gap-1.5 rounded-lg border border-brass bg-surface px-2 py-1 text-xs text-muted">
              <Dices className="size-3.5 text-gold" aria-hidden="true" />
              <select
                value={diceType}
                onChange={(e) => {
                  const nextType = e.target.value as DiceType;
                  setDiceType(nextType);
                  setDiceRollInput('');
                }}
                disabled={isBusy}
                aria-label={locale === 'en' ? 'Dice type' : 'Typ kości'}
                className="rounded bg-elevated border border-brass px-1.5 py-0.5 font-mono text-xs text-gold focus:border-gold focus:outline-none cursor-pointer"
              >
                {DICE_OPTIONS.map((opt) => (
                  <option key={opt.type} value={opt.type}>
                    {t.common.diePrefix}
                    {opt.sides}
                  </option>
                ))}
              </select>
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={DICE_OPTIONS.find((opt) => opt.type === diceType)?.sides ?? 20}
                value={diceRollInput}
                onChange={(e) => setDiceRollInput(e.target.value)}
                placeholder="—"
                disabled={isBusy}
                aria-label={t.player.diceAria}
                className="w-12 rounded bg-elevated border border-brass px-1.5 py-0.5 text-center font-mono text-sm text-parchment focus:border-gold focus:outline-none"
              />
            </div>

            {/* Oracle Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={askOracle}
              onClick={() => setAskOracle((prev) => !prev)}
              disabled={isBusy}
              className={`min-h-9 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                askOracle
                  ? 'border-gold bg-gold/20 text-gold'
                  : 'border-brass bg-surface text-muted hover:text-parchment'
              }`}
            >
              <Sparkles className="size-3.5" aria-hidden="true" />
              {t.player.askOracleToggle}
            </button>

            {/* New Scene Toggle */}
            <button
              type="button"
              role="switch"
              aria-checked={requestNewScene}
              onClick={() => setRequestNewScene((prev) => !prev)}
              disabled={isBusy}
              className={`min-h-9 inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                requestNewScene
                  ? 'border-emerald bg-emerald/20 text-emerald'
                  : 'border-brass bg-surface text-muted hover:text-parchment'
              }`}
            >
              <Compass className="size-3.5" aria-hidden="true" />
              {t.player.newSceneToggle}
            </button>
          </div>

          {/* Oracle Likelihood Selector */}
          {askOracle ? (
            <div
              className="grid grid-cols-3 gap-1.5"
              role="radiogroup"
              aria-label={t.player.likelihoodAria}
            >
              {likelihoodOptions.map((option) => {
                const selected = oracleLikelihood === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setOracleLikelihood(option.value)}
                    disabled={isBusy}
                    className={`min-h-9 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      selected
                        ? 'border-gold bg-gold/20 text-parchment'
                        : 'border-brass bg-surface text-muted hover:text-parchment'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          ) : null}

          <div className={`grid gap-2 ${!combat?.active && players.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {!combat?.active && players.length > 1 ? (
              <button
                type="button"
                onClick={handleQueueAction}
                disabled={isBusy || queuing || !actionText.trim()}
                className="min-h-12 inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald/60 bg-emerald/15 px-3 py-3 text-sm font-semibold text-parchment transition-colors hover:bg-emerald/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <CheckCircle2 className="size-4 text-emerald shrink-0" aria-hidden="true" />
                {queuing
                  ? '...'
                  : myPendingAction
                    ? locale === 'en'
                      ? 'Update Ready'
                      : 'Zaktualizuj ruch'
                    : locale === 'en'
                      ? 'Ready (Queue)'
                      : 'Gotowy (Runda)'}
              </button>
            ) : null}

            <button
              type="submit"
              disabled={
                isBusy ||
                (!actionText.trim() && (combat?.active || pendingActions.length === 0))
              }
              className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-xl bg-gold px-4 py-3 text-sm sm:text-base font-semibold text-void transition-colors hover:bg-gold-hover disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isBusy ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  {t.player.gmThinking}
                </>
              ) : (
                <>
                  <Send className="size-4" aria-hidden="true" />
                  {!combat?.active && pendingActions.length > 0
                    ? locale === 'en'
                      ? `Send Party Round (${pendingActions.length + (actionText.trim() && !myPendingAction ? 1 : 0)})`
                      : `Wyślij rundę (${pendingActions.length + (actionText.trim() && !myPendingAction ? 1 : 0)})`
                    : t.player.sendActionBtn}
                </>
              )}
            </button>
          </div>
        </form>
        )}
      </footer>
    </div>
  );
}
