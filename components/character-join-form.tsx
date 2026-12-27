'use client';

import { useState } from 'react';
import { Heart, Shield, Sparkles, UserCheck } from 'lucide-react';
import { useLanguage } from '@/components/language-provider';
import {
  normalizeRoomCode,
  writeStoredSession,
} from '@/components/use-room-sync';
import type {
  PlayerRow,
  RoomRow,
  StoredPlayerSession,
  WorldCartridge,
} from '@/types/game';

interface CharacterJoinFormProps {
  roomCode: string;
  cartridge: WorldCartridge;
  existingPlayers?: PlayerRow[];
  onJoined: (session: StoredPlayerSession, player: PlayerRow) => void;
  submitLabel?: string;
}

export function CharacterJoinForm({
  roomCode,
  cartridge,
  existingPlayers = [],
  onJoined,
  submitLabel,
}: CharacterJoinFormProps) {
  const { t } = useLanguage();
  const resolvedSubmitLabel = submitLabel ?? t.joinForm.submitDefault;
  const [selectedCharacterId, setSelectedCharacterId] = useState<string>(
    cartridge.characters[0]?.id ?? '',
  );
  const [playerName, setPlayerName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedCode = normalizeRoomCode(roomCode);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = playerName.trim();
    if (!selectedCharacterId) {
      setError(t.joinForm.errorNoCharacter);
      return;
    }
    if (!trimmedName) {
      setError(t.joinForm.errorNoName);
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const response = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'join',
          code: normalizedCode,
          characterId: selectedCharacterId,
          playerName: trimmedName,
        }),
      });
      const data = (await response.json()) as {
        room?: RoomRow;
        player?: PlayerRow;
        error?: string;
      };

      if (!response.ok || !data.room || !data.player) {
        throw new Error(data.error ?? 'Nie udało się dołączyć do pokoju.');
      }

      const session: StoredPlayerSession = {
        roomCode: normalizeRoomCode(data.room.code),
        roomId: data.room.id,
        playerId: data.player.id,
        characterId: data.player.character_id,
        playerName: data.player.player_name,
      };
      writeStoredSession(session);
      onJoined(session, data.player);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Błąd połączenia z serwerem.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-sm font-medium text-parchment">
            {t.joinForm.selectCharacter(cartridge.title)}
          </p>
          <span className="font-mono text-xs text-gold">
            {t.joinForm.codePrefix}: {normalizedCode}
          </span>
        </div>

        <div
          className="grid gap-3"
          role="radiogroup"
          aria-label={t.joinForm.selectCharacterAria}
        >
          {cartridge.characters.map((character) => {
            const isSelected = selectedCharacterId === character.id;
            const takenBy = existingPlayers.find(
              (p) => p.character_id === character.id,
            );

            return (
              <button
                key={character.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedCharacterId(character.id)}
                className={`w-full text-left rounded-xl p-4 transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-elevated border-gold ring-1 ring-gold/40'
                    : 'bg-surface/80 border-brass hover:border-gold/50 hover:bg-elevated/60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-semibold text-parchment">
                      {character.name}
                    </h3>
                    <p className="text-xs uppercase tracking-wider text-gold">
                      {character.archetype}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="inline-flex items-center gap-1 rounded-md bg-crimson/15 border border-crimson/35 px-2 py-1 text-parchment">
                      <Heart className="size-3.5 text-crimson" aria-hidden="true" />
                      {character.max_hp} {t.common.hpShort}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-gold/10 border border-gold/30 px-2 py-1 text-parchment">
                      <Shield className="size-3.5 text-gold" aria-hidden="true" />
                      {t.common.acShort} {character.ac}
                    </span>
                  </div>
                </div>

                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  {character.bio}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {character.skills.map((skill) => (
                    <span
                      key={skill}
                      className="rounded-md bg-void/70 border border-brass px-2 py-0.5 text-xs text-parchment/90"
                    >
                      {skill}
                    </span>
                  ))}
                  {takenBy ? (
                    <span className="ml-auto inline-flex items-center gap-1 text-xs text-emerald">
                      <UserCheck className="size-3.5" aria-hidden="true" />
                      {t.joinForm.playedBy}: {takenBy.player_name}
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-2">
        <label
          htmlFor={`player-name-${normalizedCode}`}
          className="block text-sm font-medium text-parchment"
        >
          {t.joinForm.playerNameLabel}
        </label>
        <input
          id={`player-name-${normalizedCode}`}
          type="text"
          value={playerName}
          onChange={(e) => setPlayerName(e.target.value)}
          placeholder={t.joinForm.playerNamePlaceholder}
          maxLength={40}
          required
          className="w-full min-h-11 rounded-lg bg-elevated border border-brass px-3.5 py-2.5 text-base text-parchment placeholder:text-muted/70 focus:border-gold focus:outline-none"
        />
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-lg border border-crimson/50 bg-crimson/15 px-3.5 py-2.5 text-sm text-parchment"
        >
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-5 py-3 text-base font-semibold text-void transition-colors hover:bg-gold-hover disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
      >
        <Sparkles className="size-4" aria-hidden="true" />
        {submitting ? t.joinForm.joining : resolvedSubmitLabel}
      </button>
    </form>
  );
}
