'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Backpack,
  BookOpen,
  CheckCircle2,
  Compass,
  Dices,
  Flame,
  Heart,
  Home,
  Lightbulb,
  Loader2,
  MapPin,
  MinusCircle,
  PlusCircle,
  Radio,
  ScrollText,
  Shield,
  Skull,
  Smartphone,
  Sparkles,
  Swords,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLanguage } from '@/components/language-provider';
import { LanguageSwitcher } from '@/components/language-switcher';
import {
  buildSpeechText,
  formatFateOutcome,
  formatRequestedRoll,
  formatSceneCheckOutcome,
  getSuggestedActions,
  hasRequestedRoll,
  resolveCharacter,
  resolveMini,
  resolveTile,
  useRoomSync,
} from '@/components/use-room-sync';
import type { MessageRow } from '@/types/game';

interface TableDirectorProps {
  roomCode: string;
}

const CHAOS_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

export function TableDirector({ roomCode }: TableDirectorProps) {
  const { locale, t } = useLanguage();
  const {
    code,
    room,
    players,
    messages,
    cartridge,
    loading,
    error,
    realtimeConnected,
  } = useRoomSync(roomCode);

  const [speakingMessageKey, setSpeakingMessageKey] = useState<string | null>(
    null,
  );
  const [readSuggestionsAloud, setReadSuggestionsAloud] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const elevenLabsDisabledRef = useRef(false);

  const speechSupported = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return typeof window !== 'undefined' && ('Audio' in window || 'speechSynthesis' in window);
      } catch {
        return false;
      }
    },
    () => false,
  );

  const stopAllAudio = useCallback(() => {
    try {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore cleanup errors.
    }
  }, []);

  useEffect(() => {
    return () => {
      stopAllAudio();
    };
  }, [stopAllAudio]);

  const latestGmMessage: MessageRow | null = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].sender_type === 'GM') return messages[i];
    }
    return null;
  }, [messages]);

  const isAdventureComplete = Boolean(room?.world_state.is_adventure_complete);

  const suggestedActions = useMemo(
    () =>
      isAdventureComplete
        ? []
        : getSuggestedActions(latestGmMessage, room?.turn_count ?? 0, locale),
    [isAdventureComplete, latestGmMessage, room?.turn_count, locale],
  );

  const currentNarrationKey = latestGmMessage?.id ?? '__initial__';
  const isSpeaking = speakingMessageKey === currentNarrationKey;

  const recentFeed = useMemo(
    () =>
      messages
        .filter((msg) => msg.id !== latestGmMessage?.id)
        .slice(-3)
        .reverse(),
    [messages, latestGmMessage?.id],
  );

  // Cancel active speech when a brand-new GM narration arrives.
  useEffect(() => {
    stopAllAudio();
  }, [currentNarrationKey, stopAllAudio]);

  function speakWithBrowser(text: string, narrationKey: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeakingMessageKey(null);
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = locale === 'en' ? 'en-US' : 'pl-PL';
    const langPrefix = locale === 'en' ? 'en' : 'pl';
    utterance.lang = targetLang;
    const voices = window.speechSynthesis.getVoices();
    const matchedVoice = voices.find((voice) =>
      voice.lang.toLowerCase().startsWith(langPrefix),
    );
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }
    utterance.onend = () => setSpeakingMessageKey(null);
    utterance.onerror = () => setSpeakingMessageKey(null);

    setSpeakingMessageKey(narrationKey);
    window.speechSynthesis.speak(utterance);
  }

  async function toggleSpeech() {
    if (!speechSupported) return;
    const rawNarration =
      latestGmMessage?.content ?? cartridge?.starting_scene.narration ?? '';
    const text = readSuggestionsAloud
      ? buildSpeechText(rawNarration, suggestedActions, locale)
      : rawNarration.trim();
    if (!text) return;

    try {
      if (isSpeaking) {
        stopAllAudio();
        setSpeakingMessageKey(null);
        return;
      }

      stopAllAudio();
      setSpeakingMessageKey(currentNarrationKey);

      if (!elevenLabsDisabledRef.current) {
        try {
          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, language: locale }),
          });

          if (res.status === 501) {
            // Remember that ELEVENLABS_API_KEY is not configured for this session.
            elevenLabsDisabledRef.current = true;
          } else if (res.ok) {
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const audio = new Audio(url);
            audioRef.current = audio;
            audioUrlRef.current = url;
            audio.onended = () => {
              stopAllAudio();
              setSpeakingMessageKey(null);
            };
            audio.onerror = () => {
              stopAllAudio();
              setSpeakingMessageKey(null);
            };
            await audio.play();
            return;
          }
        } catch {
          // Fall back to browser speech synthesis below.
        }
      }

      speakWithBrowser(text, currentNarrationKey);
    } catch {
      stopAllAudio();
      setSpeakingMessageKey(null);
    }
  }

  if (loading) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center gap-3 px-6 text-center">
        <Loader2 className="size-8 animate-spin text-gold" aria-hidden="true" />
        <p className="font-display text-2xl text-parchment">
          {t.table.connecting(code)}
        </p>
      </main>
    );
  }

  if (error || !room || !cartridge) {
    return (
      <main className="min-h-dvh flex items-center justify-center px-6 text-center">
        <div className="grimoire-panel rounded-2xl p-8 max-w-md w-full space-y-4">
          <AlertTriangle
            className="mx-auto size-10 text-crimson"
            aria-hidden="true"
          />
          <h1 className="font-display text-2xl font-bold text-parchment">
            {t.table.notFoundTitle}
          </h1>
          <p className="text-base text-muted">
            {error ?? t.table.notFoundFallback}
          </p>
          <Link
            href="/"
            className="min-h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-6 py-3 text-base font-semibold text-void hover:bg-gold-hover transition-colors"
          >
            <Home className="size-4" aria-hidden="true" />
            {t.common.backToLobby}
          </Link>
        </div>
      </main>
    );
  }

  const setup = room.last_table_setup;
  const isNewTile = Boolean(setup?.tile_to_place);
  const activeTileId = setup?.tile_to_place ?? room.world_state.current_tile;
  const activeTile = resolveTile(cartridge, activeTileId);
  const spawnMinis = setup?.spawn_minis ?? [];
  const removeMinis = setup?.remove_minis ?? [];
  const activeMinis = room.world_state.active_minis ?? [];
  const activeEnemies = room.world_state.active_enemies ?? [];
  const combat = room.world_state.combat ?? null;
  const pendingActions = room.world_state.pending_actions ?? [];
  const inventoryMap = room.world_state.player_inventory ?? {};
  const endingType = room.world_state.ending_type ?? null;
  const monsterAttackSummary =
    latestGmMessage?.oracle_meta?.monster_attack_summary ?? null;
  const hasMiniDelta = spawnMinis.length > 0 || removeMinis.length > 0;
  const activeRoll =
    latestGmMessage && hasRequestedRoll(latestGmMessage.requested_roll)
      ? latestGmMessage.requested_roll
      : null;

  return (
    <div className="min-h-dvh flex flex-col px-4 py-5 sm:px-6 lg:px-8 lg:py-6 max-w-[1600px] mx-auto w-full gap-5">
      {/* Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-brass pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-gold/15 border border-gold/40 text-gold">
            <BookOpen className="size-6" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-gold">
              {t.table.headerEyebrow}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-parchment">
              {cartridge.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <LanguageSwitcher />

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              realtimeConnected
                ? 'border-emerald/45 bg-emerald/15 text-emerald'
                : 'border-brass bg-surface text-muted'
            }`}
          >
            <Radio className="size-3.5" aria-hidden="true" />
            {realtimeConnected ? t.table.live : t.table.polling}
          </span>

          <Link
            href={`/play/${encodeURIComponent(room.code)}`}
            className="min-h-10 inline-flex items-center gap-2 rounded-lg border border-brass bg-surface px-3.5 py-2 text-sm font-medium text-parchment hover:border-gold/50 transition-colors"
          >
            <Smartphone className="size-4 text-gold" aria-hidden="true" />
            {t.table.playerController}
          </Link>
        </div>
      </header>

      {/* Main Grid: Table Director + Narration on left, Party/Chaos/Threads sidebar on right */}
      <div className="grid flex-1 gap-6 lg:grid-cols-[1fr_360px] lg:items-start">
        <main className="space-y-6">
          {/* Adventure Complete Epilogue Banner */}
          {isAdventureComplete ? (
            <section
              role="status"
              className="rounded-2xl border-2 border-gold bg-gold/15 p-6 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3.5">
                <Trophy className="size-9 shrink-0 text-gold" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                    {locale === 'en' ? 'Adventure Complete · Epilogue' : 'Koniec Przygody · Epilog'}
                    {endingType ? ` · ${endingType}` : ''}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-parchment">
                    {locale === 'en'
                      ? 'The Chronicle Has Reached Its Finale'
                      : 'Kronika dobiegła końca'}
                  </h2>
                </div>
              </div>
              <Link
                href="/"
                className="min-h-11 inline-flex items-center gap-2 rounded-xl bg-gold px-5 py-2.5 text-sm font-semibold text-void hover:bg-gold-hover transition-colors"
              >
                <Home className="size-4" aria-hidden="true" />
                {t.common.backToLobby}
              </Link>
            </section>
          ) : null}

          {/* Combat Initiative Tracker */}
          {combat?.active && combat.order.length > 0 && !isAdventureComplete ? (
            <section
              aria-label={locale === 'en' ? 'Combat Initiative' : 'Kolejka Inicjatywy'}
              className="rounded-2xl border-2 border-crimson/60 bg-crimson/10 px-5 py-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-crimson">
                  <Swords className="size-4" aria-hidden="true" />
                  {locale === 'en'
                    ? `Combat Initiative · Round ${combat.round}`
                    : `Walka · Kolejka Inicjatywy (Runda ${combat.round})`}
                </p>
                {combat.order[combat.active_index] ? (
                  <span className="rounded-full border border-gold/50 bg-gold/15 px-3 py-0.5 text-xs font-semibold text-gold">
                    {locale === 'en' ? 'Active turn:' : 'Teraz ruch:'}{' '}
                    {combat.order[combat.active_index].name}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2">
                {combat.order.map((entry, idx) => {
                  const isCurrent = idx === combat.active_index;
                  const isEnemy = entry.kind === 'enemy';
                  return (
                    <div
                      key={`${entry.kind}-${entry.id}`}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-sm transition-colors ${
                        isCurrent
                          ? isEnemy
                            ? 'border-crimson bg-crimson/30 text-parchment font-bold ring-1 ring-crimson'
                            : 'border-gold bg-gold/25 text-parchment font-bold ring-1 ring-gold'
                          : 'border-brass bg-void/70 text-muted'
                      }`}
                    >
                      <span className="font-mono text-xs text-gold">
                        {entry.initiative}
                      </span>
                      <span>{entry.name}</span>
                      {isEnemy ? (
                        <Skull className="size-3.5 text-crimson" aria-hidden="true" />
                      ) : null}
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* Exploration Party Queue Status */}
          {!combat?.active && pendingActions.length > 0 && !isAdventureComplete ? (
            <section className="rounded-2xl border border-emerald/45 bg-emerald/10 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="size-4 text-emerald shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald">
                  {locale === 'en' ? 'Party declarations ready:' : 'Deklaracje w tej rundzie:'}
                </span>
                {pendingActions.map((item) => (
                  <span
                    key={item.playerId}
                    className="rounded-md border border-emerald/45 bg-void/70 px-2.5 py-0.5 text-xs font-medium text-parchment"
                  >
                    {item.characterName} ✓
                  </span>
                ))}
              </div>
              <span className="font-mono text-xs text-muted">
                {pendingActions.length} / {Math.max(players.length, pendingActions.length)}
              </span>
            </section>
          ) : null}

          {/* Prominent Physical Table Director Card */}
          <section
            aria-labelledby="table-director-heading"
            className="grimoire-panel-featured rounded-2xl p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <MapPin className="size-6 text-gold" aria-hidden="true" />
                <h2
                  id="table-director-heading"
                  className="font-display text-xl sm:text-2xl font-bold text-gold tracking-wide"
                >
                  {t.table.directorHeading}
                </h2>
              </div>
              <span className="font-mono text-xs uppercase tracking-widest text-muted">
                {t.common.turn} {room.turn_count}
              </span>
            </div>

            <div className={`grid gap-4 ${hasMiniDelta ? 'md:grid-cols-3' : 'md:grid-cols-2'}`}>
              {/* Physical Tile */}
              <div className="rounded-xl border border-gold/40 bg-void/70 p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-widest text-gold">
                  {isNewTile ? t.table.newTile : t.table.currentTile}
                </p>
                {activeTileId ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-lg font-bold text-parchment">
                        {activeTile ? activeTile.name : activeTileId}
                      </span>
                      <span className="rounded-md bg-gold/20 border border-gold/45 px-2 py-0.5 font-mono text-xs font-semibold text-gold">
                        {activeTileId}
                      </span>
                    </div>
                    {activeTile?.description ? (
                      <p className="text-sm text-muted leading-snug">
                        {activeTile.description}
                      </p>
                    ) : null}
                  </>
                ) : (
                  <p className="text-base text-muted">{t.table.noBoardChanges}</p>
                )}
              </div>

              {hasMiniDelta ? (
                <>
                  {/* Minis to Spawn */}
                  <div className="rounded-xl border border-emerald/40 bg-emerald/10 p-4 space-y-2.5">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-emerald">
                      <PlusCircle className="size-4" aria-hidden="true" />
                      {t.table.spawnMinis}
                    </p>
                    {spawnMinis.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {spawnMinis.map((id) => {
                          const mini = resolveMini(cartridge, id);
                          return (
                            <span
                              key={`spawn-${id}`}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald/20 border border-emerald/55 px-3 py-1.5 text-sm font-semibold text-parchment"
                            >
                              <span>{mini ? mini.name : id}</span>
                              <span className="font-mono text-xs text-emerald">
                                {id}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-muted">{t.table.noNewMinis}</p>
                    )}
                  </div>

                  {/* Minis to Remove */}
                  <div className="rounded-xl border border-crimson/40 bg-crimson/10 p-4 space-y-2.5">
                    <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-crimson">
                      <MinusCircle className="size-4" aria-hidden="true" />
                      {t.table.removeMinis}
                    </p>
                    {removeMinis.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {removeMinis.map((id) => {
                          const mini = resolveMini(cartridge, id);
                          return (
                            <span
                              key={`remove-${id}`}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-crimson/20 border border-crimson/55 px-3 py-1.5 text-sm font-semibold text-parchment"
                            >
                              <span>{mini ? mini.name : id}</span>
                              <span className="font-mono text-xs text-crimson">
                                {id}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-sm text-muted">{t.table.noRemovedMinis}</p>
                    )}
                  </div>
                </>
              ) : (
                /* Currently active minis on the board */
                <div className="rounded-xl border border-brass bg-void/70 p-4 space-y-2.5">
                  <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-parchment">
                    <Users className="size-4 text-gold" aria-hidden="true" />
                    {t.table.activeMinis}
                  </p>
                  {activeMinis.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {activeMinis.map((id) => {
                        const mini = resolveMini(cartridge, id);
                        return (
                          <span
                            key={`active-${id}`}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-surface border border-brass px-3 py-1.5 text-sm font-medium text-parchment"
                          >
                            <span>{mini ? mini.name : id}</span>
                            <span className="font-mono text-xs text-muted">
                              {id}
                            </span>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-muted">{t.table.noActiveMinis}</p>
                  )}
                </div>
              )}
            </div>

            {setup?.layout_hint ? (
              <div className="rounded-xl border border-brass bg-surface/90 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted mb-1">
                  {t.table.layoutHint}
                </p>
                <p className="text-base sm:text-lg text-parchment leading-relaxed">
                  {setup.layout_hint}
                </p>
              </div>
            ) : null}

            {/* Active Enemies Boss / Combat HP Bars */}
            {activeEnemies.length > 0 ? (
              <div className="rounded-xl border border-crimson/55 bg-crimson/10 p-4 space-y-3">
                <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-crimson">
                  <Skull className="size-4" aria-hidden="true" />
                  {t.table.activeEnemiesHeading}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {activeEnemies.map((enemy) => {
                    const ratio =
                      enemy.max_hp > 0
                        ? Math.max(
                            0,
                            Math.min(100, (enemy.current_hp / enemy.max_hp) * 100),
                          )
                        : 0;
                    return (
                      <div
                        key={enemy.id}
                        className="rounded-lg border border-crimson/40 bg-void/75 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-display text-base font-bold text-parchment truncate">
                              {enemy.name}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-surface border border-brass px-1.5 py-0.5 font-mono text-xs text-gold">
                              <Shield className="size-3" aria-hidden="true" />
                              {t.common.acShort} {enemy.ac}
                            </span>
                          </div>
                          <span className="font-mono text-sm font-bold text-crimson">
                            {enemy.current_hp}/{enemy.max_hp} {t.common.hpShort}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface border border-crimson/35">
                          <div
                            className="h-full bg-crimson transition-all"
                            style={{ width: `${ratio}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </section>

          {/* Main Narrative Display */}
          <section
            aria-labelledby="narrative-heading"
            className="grimoire-panel rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ScrollText className="size-6 text-gold" aria-hidden="true" />
                <h2
                  id="narrative-heading"
                  className="font-display text-xl sm:text-2xl font-semibold text-parchment"
                >
                  {t.table.gmVoiceHeading}
                </h2>
              </div>

              {speechSupported ? (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={readSuggestionsAloud}
                    onClick={() => setReadSuggestionsAloud((prev) => !prev)}
                    className={`min-h-10 inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      readSuggestionsAloud
                        ? 'border-gold/45 bg-gold/10 text-gold'
                        : 'border-brass bg-void/50 text-muted hover:text-parchment'
                    }`}
                  >
                    <Lightbulb className="size-3.5" aria-hidden="true" />
                    {locale === 'en' ? 'Read hints' : 'Czytaj podpowiedzi'}
                  </button>

                  <button
                    type="button"
                    onClick={toggleSpeech}
                    className={`min-h-11 inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                      isSpeaking
                        ? 'border-crimson/60 bg-crimson/20 text-parchment hover:bg-crimson/30'
                        : 'border-gold/50 bg-gold/15 text-gold hover:bg-gold/25'
                    }`}
                  >
                    {isSpeaking ? (
                      <>
                        <VolumeX className="size-4 text-crimson" aria-hidden="true" />
                        {t.table.stopVoice}
                      </>
                    ) : (
                      <>
                        <Volume2 className="size-4" aria-hidden="true" />
                        {t.table.readAloud}
                      </>
                    )}
                  </button>
                </div>
              ) : null}
            </div>

            {monsterAttackSummary ? (
              <div
                role="status"
                className="rounded-xl border border-crimson/60 bg-crimson/15 px-4 py-3 flex items-center gap-3 text-sm sm:text-base font-semibold text-parchment"
              >
                <Skull className="size-5 shrink-0 text-crimson" aria-hidden="true" />
                <span>{monsterAttackSummary}</span>
              </div>
            ) : null}

            {room.is_processing ? (
              <div
                role="status"
                aria-live="polite"
                className="flex items-center gap-3 rounded-xl border border-gold/50 bg-gold/10 px-5 py-4 text-lg text-gold"
              >
                <Loader2 className="size-5 animate-spin shrink-0" aria-hidden="true" />
                {t.table.gmThinking}
              </div>
            ) : null}

            {/* Active Requested Roll Callout */}
            {activeRoll ? (
              <div
                role="status"
                aria-live="polite"
                className="rounded-xl border-2 border-gold/70 bg-gold/15 px-5 py-4 flex items-center gap-3.5"
              >
                <Dices className="size-7 shrink-0 text-gold" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-gold">
                    {t.table.requestedRollHeading}
                  </p>
                  <p className="text-xl font-bold text-parchment">
                    {formatRequestedRoll(activeRoll, locale)}
                  </p>
                </div>
              </div>
            ) : null}

            <div className="text-xl lg:text-2xl leading-relaxed text-parchment whitespace-pre-line">
              {latestGmMessage?.content ?? cartridge.starting_scene.narration}
            </div>

            {/* Suggested Next Moves (also read aloud by TTS) */}
            {suggestedActions.length > 0 ? (
              <div className="rounded-xl border border-gold/30 bg-void/55 p-4 space-y-2.5">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-gold">
                  <Lightbulb className="size-4" aria-hidden="true" />
                  {t.table.suggestionsHeading}
                </p>
                <ol className="grid gap-2 sm:grid-cols-3">
                  {suggestedActions.map((idea, idx) => (
                    <li
                      key={`${idx}-${idea}`}
                      className="rounded-lg border border-brass bg-surface/85 px-3.5 py-2.5 text-sm sm:text-base text-parchment/95 leading-snug"
                    >
                      <span className="mr-1.5 font-mono text-xs font-bold text-gold">
                        {idx + 1}.
                      </span>
                      {idea}
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}

            {/* Oracle Metadata for latest GM message */}
            {latestGmMessage?.oracle_meta &&
            (latestGmMessage.oracle_meta.fate ||
              latestGmMessage.oracle_meta.sceneCheck ||
              latestGmMessage.oracle_meta.inspiration) ? (
              <div className="flex flex-wrap gap-2 border-t border-brass pt-4 text-sm">
                {latestGmMessage.oracle_meta.fate ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-gold/15 border border-gold/40 px-3 py-1 font-mono text-gold">
                    <Sparkles className="size-4" aria-hidden="true" />
                    {t.table.oraclePrefix}: {formatFateOutcome(latestGmMessage.oracle_meta.fate.outcome, locale)} ({t.common.diePrefix}100: {latestGmMessage.oracle_meta.fate.roll})
                  </span>
                ) : null}
                {latestGmMessage.oracle_meta.sceneCheck ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-crimson/15 border border-crimson/40 px-3 py-1 font-mono text-parchment">
                    <Compass className="size-4 text-crimson" aria-hidden="true" />
                    {formatSceneCheckOutcome(latestGmMessage.oracle_meta.sceneCheck.outcome, locale)} ({t.common.diePrefix}10: {latestGmMessage.oracle_meta.sceneCheck.roll})
                  </span>
                ) : null}
                {latestGmMessage.oracle_meta.inspiration ? (
                  <span className="rounded-lg bg-elevated border border-brass px-3 py-1 text-muted">
                    {t.table.inspirationPrefix}: {latestGmMessage.oracle_meta.inspiration.action}{' '}
                    + {latestGmMessage.oracle_meta.inspiration.theme}
                  </span>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* Compact Recent Log */}
          {recentFeed.length > 1 ? (
            <section
              aria-labelledby="recent-log-heading"
              className="grimoire-panel rounded-2xl p-5 space-y-3"
            >
              <h3
                id="recent-log-heading"
                className="text-xs font-semibold uppercase tracking-widest text-muted"
              >
                {t.table.recentLogHeading}
              </h3>
              <ul className="space-y-2.5">
                {recentFeed.map((msg) => (
                  <li
                    key={msg.id}
                    className="rounded-xl border border-brass/70 bg-void/50 px-4 py-3 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs mb-1">
                      <span
                        className={
                          msg.sender_type === 'GM'
                            ? 'font-display font-semibold text-gold'
                            : msg.sender_type === 'PLAYER'
                              ? 'font-semibold text-emerald'
                              : 'uppercase text-muted'
                        }
                      >
                        {msg.sender_type === 'GM'
                          ? t.common.gmName
                          : msg.sender_name}
                      </span>
                      <span className="font-mono text-muted">
                        {t.common.turn} {msg.turn_number}
                      </span>
                    </div>
                    <p className="text-muted line-clamp-2">{msg.content}</p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </main>

        {/* Sidebar */}
        <aside className="space-y-5">
          {/* Room Code, Act & Chaos Meter */}
          <section className="grimoire-panel rounded-2xl p-5 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs uppercase tracking-widest text-muted">
                  {t.table.roomCodeHeading}
                </p>
                <p className="font-mono text-3xl font-bold tracking-[0.2em] text-gold">
                  {room.code}
                </p>
              </div>
              <div className="rounded-xl border border-gold/40 bg-gold/10 px-3.5 py-2 text-center">
                <p className="text-[0.65rem] uppercase tracking-widest text-gold">
                  {t.table.progressHeading}
                </p>
                <p className="font-display text-lg font-bold text-parchment">
                  {t.common.act} {room.act}/3
                </p>
              </div>
            </div>

            {/* Visual Chaos Factor Meter (1-9 pips) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="inline-flex items-center gap-1.5 font-semibold text-parchment">
                  <Flame className="size-4 text-crimson" aria-hidden="true" />
                  {t.table.chaosFactorHeading}
                </span>
                <span className="font-mono font-bold text-crimson">
                  {room.chaos_factor} / 9
                </span>
              </div>
              <div
                className="grid grid-cols-9 gap-1.5"
                role="meter"
                aria-label={t.table.chaosFactorHeading}
                aria-valuemin={1}
                aria-valuemax={9}
                aria-valuenow={room.chaos_factor}
              >
                {CHAOS_LEVELS.map((level) => {
                  const active = level <= room.chaos_factor;
                  return (
                    <div
                      key={level}
                      className={`h-3 rounded-sm border transition-colors ${
                        active
                          ? level >= 7
                            ? 'bg-crimson border-crimson'
                            : 'bg-gold border-gold'
                          : 'bg-elevated border-brass'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </section>

          {/* Party HP Bars */}
          <section
            aria-labelledby="party-heading"
            className="grimoire-panel rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2
                id="party-heading"
                className="inline-flex items-center gap-2 font-display text-lg font-semibold text-parchment"
              >
                <Users className="size-5 text-gold" aria-hidden="true" />
                {t.table.partyHeading}
              </h2>
              <span className="font-mono text-xs text-muted">
                {players.length} / {cartridge.characters.length}
              </span>
            </div>

            {players.length === 0 ? (
              <p className="rounded-xl border border-dashed border-brass bg-void/40 p-4 text-sm text-muted">
                {t.table.partyEmptyBefore}
                <span className="font-mono font-semibold text-gold">
                  {room.code}
                </span>
                {t.table.partyEmptyAfter}
              </p>
            ) : (
              <ul className="space-y-3">
                {players.map((player) => {
                  const character = resolveCharacter(
                    cartridge,
                    player.character_id,
                  );
                  const ratio =
                    player.max_hp > 0
                      ? Math.max(
                          0,
                          Math.min(100, (player.current_hp / player.max_hp) * 100),
                        )
                      : 0;

                  return (
                    <li
                      key={player.id}
                      className="rounded-xl border border-brass bg-elevated/70 p-3.5 space-y-2"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display text-base font-semibold text-parchment truncate">
                            {character?.name ?? player.character_id}
                          </p>
                          <p className="text-xs text-muted truncate">
                            {t.common.playerLabel}: {player.player_name}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 font-mono text-sm font-bold text-parchment shrink-0">
                          <Heart
                            className="size-3.5 text-crimson"
                            aria-hidden="true"
                          />
                          {player.current_hp}/{player.max_hp}
                        </span>
                      </div>

                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-void border border-brass">
                        <div
                          className={`h-full transition-all ${
                            ratio <= 30
                              ? 'bg-crimson'
                              : ratio <= 60
                                ? 'bg-gold'
                                : 'bg-emerald'
                          }`}
                          style={{ width: `${ratio}%` }}
                        />
                      </div>

                      {(inventoryMap[player.character_id]?.length ?? 0) > 0 ? (
                        <div className="flex flex-wrap items-center gap-1 pt-1">
                          <Backpack
                            className="size-3 text-gold shrink-0"
                            aria-hidden="true"
                          />
                          {inventoryMap[player.character_id].map((item, i) => (
                            <span
                              key={`${item}-${i}`}
                              className="rounded bg-void/80 border border-gold/30 px-1.5 py-0.5 text-[11px] text-parchment/90"
                            >
                              {item}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Active Quest Threads & Summary */}
          <section
            aria-labelledby="threads-heading"
            className="grimoire-panel rounded-2xl p-5 space-y-4"
          >
            <h2
              id="threads-heading"
              className="font-display text-lg font-semibold text-parchment"
            >
              {t.table.activeThreadsHeading}
            </h2>

            {room.world_state.active_threads.length > 0 ? (
              <ul className="space-y-2">
                {room.world_state.active_threads.map((thread, idx) => (
                  <li
                    key={`${thread}-${idx}`}
                    className="flex items-start gap-2 text-sm text-parchment leading-snug"
                  >
                    <span
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-gold"
                      aria-hidden="true"
                    />
                    <span>{thread}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">{t.table.noThreads}</p>
            )}

            {room.world_state.summary ? (
              <div className="border-t border-brass pt-3.5 space-y-1.5">
                <p className="text-xs font-semibold uppercase tracking-widest text-muted">
                  {t.table.summaryHeading}
                </p>
                <p className="text-sm leading-relaxed text-muted">
                  {room.world_state.summary}
                </p>
              </div>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
