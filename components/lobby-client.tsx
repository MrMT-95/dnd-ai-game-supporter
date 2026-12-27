'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  Dices,
  Download,
  FilePlus2,
  Flame,
  Monitor,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { CharacterJoinForm } from '@/components/character-join-form';
import { useLanguage } from '@/components/language-provider';
import { normalizeRoomCode } from '@/components/use-room-sync';
import { WorldBuilderModal } from '@/components/world-builder-modal';
import { isBuiltinWorld, slugifyWorldId } from '@/lib/worlds/validation';
import type { PlayerRow, RoomRow, WorldCartridge } from '@/types/game';

interface CreatedRoomState {
  room: RoomRow;
  cartridge: WorldCartridge;
}

interface LookupRoomState {
  room: RoomRow;
  players: PlayerRow[];
  cartridge: WorldCartridge;
}

interface BuilderModalState {
  mode: 'create' | 'edit';
  initialCartridge?: WorldCartridge;
}

export function LobbyClient() {
  const router = useRouter();
  const { t } = useLanguage();

  // Create room state
  const [worlds, setWorlds] = useState<WorldCartridge[]>([]);
  const [worldsLoading, setWorldsLoading] = useState(true);
  const [worldsError, setWorldsError] = useState<string | null>(null);
  const [worldsNotice, setWorldsNotice] = useState<string | null>(null);
  const [selectedWorldId, setSelectedWorldId] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedRoomState | null>(null);
  const [copied, setCopied] = useState(false);

  // Scenario builder / upload / delete state
  const [builderModal, setBuilderModal] = useState<BuilderModalState | null>(
    null,
  );
  const [uploadingJson, setUploadingJson] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const quickUploadInputRef = useRef<HTMLInputElement | null>(null);

  // Join room state
  const [codeInput, setCodeInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookedUp, setLookedUp] = useState<LookupRoomState | null>(null);

  useEffect(() => {
    let active = true;
    async function loadWorlds() {
      try {
        const res = await fetch('/api/worlds', { cache: 'no-store' });
        const data = (await res.json()) as {
          worlds?: WorldCartridge[];
          error?: string;
        };
        if (!res.ok || !Array.isArray(data.worlds)) {
          throw new Error(data.error ?? 'Nie udało się wczytać światów.');
        }
        if (!active) return;
        setWorlds(data.worlds);
        if (data.worlds.length > 0) {
          setSelectedWorldId(data.worlds[0].world_id);
        }
      } catch (err) {
        if (!active) return;
        setWorldsError(
          err instanceof Error
            ? err.message
            : 'Błąd podczas ładowania kartridży światów.',
        );
      } finally {
        if (active) setWorldsLoading(false);
      }
    }
    void loadWorlds();
    return () => {
      active = false;
    };
  }, []);

  async function handleQuickUploadJson(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadingJson(true);
    setWorldsError(null);
    setWorldsNotice(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WorldCartridge;

      const res = await fetch('/api/worlds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cartridge: parsed, overwrite: false }),
      });
      const data = (await res.json()) as {
        world?: WorldCartridge;
        worlds?: WorldCartridge[];
        error?: string;
      };

      if (!res.ok || !data.world) {
        // Open in visual editor if the file needs tweaks (e.g. duplicate ID or missing field).
        if (res.status === 400 || res.status === 403 || res.status === 409) {
          const suggestedId =
            typeof parsed.world_id === 'string' && parsed.world_id.trim()
              ? `${slugifyWorldId(parsed.world_id)}_kopia`
              : slugifyWorldId(file.name.replace(/\.json$/i, ''));
          setBuilderModal({
            mode: 'create',
            initialCartridge: {
              ...parsed,
              world_id: suggestedId,
            },
          });
          setWorldsError(
            t.lobby.uploadNeedsFix(data.error ?? 'Plik wymaga poprawki.'),
          );
          return;
        }
        throw new Error(data.error ?? 'Nie udało się wgrać scenariusza.');
      }

      if (Array.isArray(data.worlds)) {
        setWorlds(data.worlds);
      } else {
        setWorlds((prev) => [...prev, data.world!]);
      }
      setSelectedWorldId(data.world.world_id);
      setWorldsNotice(t.lobby.uploadedNotice(data.world.title));
    } catch (err) {
      setWorldsError(
        err instanceof Error
          ? err.message
          : 'Nie udało się odczytać pliku JSON.',
      );
    } finally {
      setUploadingJson(false);
    }
  }

  function handleExportWorld(world: WorldCartridge) {
    try {
      const blob = new Blob([`${JSON.stringify(world, null, 2)}\n`], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${world.world_id}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setWorldsError('Nie udało się wyeksportować pliku w tej przeglądarce.');
    }
  }

  function handleDuplicateAsTemplate(world: WorldCartridge) {
    setWorldsError(null);
    setWorldsNotice(null);
    setBuilderModal({
      mode: 'create',
      initialCartridge: {
        ...world,
        world_id: `${slugifyWorldId(world.world_id)}_wlasny`,
        title: `${world.title} (Własna wersja)`,
      },
    });
  }

  async function handleDeleteWorld(worldId: string) {
    setDeletingId(worldId);
    setWorldsError(null);
    setWorldsNotice(null);

    try {
      const res = await fetch(`/api/worlds/${encodeURIComponent(worldId)}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as {
        worlds?: WorldCartridge[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? 'Nie udało się usunąć scenariusza.');
      }
      const nextWorlds = Array.isArray(data.worlds)
        ? data.worlds
        : worlds.filter((w) => w.world_id !== worldId);
      setWorlds(nextWorlds);
      if (selectedWorldId === worldId) {
        setSelectedWorldId(nextWorlds[0]?.world_id ?? '');
      }
      setConfirmDeleteId(null);
      setWorldsNotice(t.lobby.deletedNotice);
    } catch (err) {
      setWorldsError(
        err instanceof Error ? err.message : 'Błąd podczas usuwania scenariusza.',
      );
    } finally {
      setDeletingId(null);
    }
  }

  async function handleCreateRoom() {
    if (!selectedWorldId) return;
    setCreating(true);
    setCreateError(null);
    setCopied(false);

    try {
      const res = await fetch('/api/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create', worldId: selectedWorldId }),
      });
      const data = (await res.json()) as {
        room?: RoomRow;
        cartridge?: WorldCartridge;
        error?: string;
      };
      if (!res.ok || !data.room || !data.cartridge) {
        throw new Error(data.error ?? 'Nie udało się utworzyć pokoju.');
      }
      setCreated({ room: data.room, cartridge: data.cartridge });
      setCodeInput(normalizeRoomCode(data.room.code));
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Błąd połączenia z serwerem.',
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleCopyCode(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  async function lookupRoom(rawCode: string) {
    const normalized = normalizeRoomCode(rawCode);
    if (normalized.length < 4) {
      setLookupError(t.lobby.invalidCodeError);
      return;
    }

    setLookupLoading(true);
    setLookupError(null);

    try {
      const res = await fetch(
        `/api/rooms?code=${encodeURIComponent(normalized)}`,
        { cache: 'no-store' },
      );
      const data = (await res.json()) as {
        room?: RoomRow;
        players?: PlayerRow[];
        cartridge?: WorldCartridge;
        error?: string;
      };
      if (!res.ok || !data.room || !data.cartridge) {
        throw new Error(data.error ?? 'Nie znaleziono pokoju o tym kodzie.');
      }
      setLookedUp({
        room: data.room,
        players: Array.isArray(data.players) ? data.players : [],
        cartridge: data.cartridge,
      });
    } catch (err) {
      setLookedUp(null);
      setLookupError(
        err instanceof Error ? err.message : 'Nie udało się odszukać pokoju.',
      );
    } finally {
      setLookupLoading(false);
    }
  }

  function handleLookupSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void lookupRoom(codeInput);
  }

  const normalizedInputCode = normalizeRoomCode(codeInput);

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
        {/* Create New Game */}
        <section
          aria-labelledby="create-game-heading"
          className="grimoire-panel rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-gold/15 border border-gold/35 text-gold">
              <BookOpen className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="create-game-heading"
                className="font-display text-xl font-semibold text-parchment"
              >
                {t.lobby.createTitle}
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                {t.lobby.createSubtitle}
              </p>
            </div>
          </div>

          {/* Scenario management actions */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setWorldsError(null);
                setWorldsNotice(null);
                setBuilderModal({ mode: 'create' });
              }}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-gold/45 bg-gold/15 px-3.5 py-2 text-sm font-semibold text-gold hover:bg-gold/25 transition-colors cursor-pointer"
            >
              <FilePlus2 className="size-4" aria-hidden="true" />
              {t.lobby.createScenarioBtn}
            </button>

            <input
              ref={quickUploadInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleQuickUploadJson}
            />
            <button
              type="button"
              disabled={uploadingJson}
              onClick={() => quickUploadInputRef.current?.click()}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-brass bg-elevated px-3.5 py-2 text-sm font-medium text-parchment hover:border-gold/50 disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Upload className="size-4 text-gold" aria-hidden="true" />
              {uploadingJson ? t.lobby.uploadingJson : t.lobby.uploadJsonBtn}
            </button>
          </div>

          {worldsNotice ? (
            <p className="rounded-xl border border-emerald/45 bg-emerald/15 px-3.5 py-2.5 text-sm text-parchment">
              {worldsNotice}
            </p>
          ) : null}

          {worldsError ? (
            <p
              role="alert"
              className="rounded-xl border border-crimson/50 bg-crimson/15 p-4 text-sm text-parchment"
            >
              {worldsError}
            </p>
          ) : null}

          {worldsLoading ? (
            <div className="rounded-xl border border-brass bg-elevated/60 p-4 text-sm text-muted">
              {t.lobby.loadingWorlds}
            </div>
          ) : worlds.length === 0 ? (
            <div className="rounded-xl border border-brass bg-elevated/60 p-4 text-sm text-muted">
              {t.lobby.noWorlds}
            </div>
          ) : (
            <div
              className="space-y-3"
              role="radiogroup"
              aria-label={t.lobby.worldChoiceAria}
            >
              {worlds.map((world) => {
                const isSelected = world.world_id === selectedWorldId;
                const builtin = isBuiltinWorld(world.world_id);
                const confirmingDelete = confirmDeleteId === world.world_id;

                return (
                  <div
                    key={world.world_id}
                    className={`rounded-xl transition-colors border ${
                      isSelected
                        ? 'bg-elevated border-gold ring-1 ring-gold/40'
                        : 'bg-void/50 border-brass hover:border-gold/50'
                    }`}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      onClick={() => setSelectedWorldId(world.world_id)}
                      className="w-full text-left p-4 cursor-pointer rounded-t-xl"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-base font-semibold text-parchment">
                            {world.title}
                          </h3>
                          <span
                            className={`rounded px-2 py-0.5 text-[11px] font-medium uppercase tracking-wider border ${
                              builtin
                                ? 'border-gold/35 bg-gold/10 text-gold'
                                : 'border-emerald/40 bg-emerald/15 text-emerald'
                            }`}
                          >
                            {builtin ? t.lobby.badgeBuiltin : t.lobby.badgeCustom}
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-md bg-crimson/15 border border-crimson/35 px-2 py-0.5 font-mono text-xs text-parchment">
                          <Flame
                            className="size-3.5 text-crimson"
                            aria-hidden="true"
                          />
                          {t.common.chaos} {world.initial_chaos_factor}/9
                        </span>
                      </div>
                      <p className="mt-2 text-sm leading-relaxed text-muted line-clamp-3">
                        {world.system_rules}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted font-mono">
                        <span className="rounded bg-surface px-2 py-0.5 border border-brass">
                          {world.characters.length} {t.lobby.charactersCount}
                        </span>
                        <span className="rounded bg-surface px-2 py-0.5 border border-brass">
                          {world.physical_tiles.length} {t.lobby.tilesCount}
                        </span>
                        <span className="rounded bg-surface px-2 py-0.5 border border-brass">
                          {world.physical_minis.length} {t.lobby.minisCount}
                        </span>
                      </div>
                    </button>

                    {/* Per-world actions */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-brass/70 px-4 py-2.5 bg-surface/40 rounded-b-xl">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleExportWorld(world)}
                          className="inline-flex items-center gap-1 rounded-md border border-brass bg-void/60 px-2.5 py-1 text-xs font-medium text-muted hover:text-parchment hover:border-gold/45 transition-colors cursor-pointer"
                        >
                          <Download className="size-3.5" aria-hidden="true" />
                          {t.common.export}
                        </button>

                        {builtin ? (
                          <button
                            type="button"
                            onClick={() => handleDuplicateAsTemplate(world)}
                            className="inline-flex items-center gap-1 rounded-md border border-brass bg-void/60 px-2.5 py-1 text-xs font-medium text-muted hover:text-parchment hover:border-gold/45 transition-colors cursor-pointer"
                          >
                            <Copy className="size-3.5" aria-hidden="true" />
                            {t.lobby.useAsTemplate}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setWorldsError(null);
                              setWorldsNotice(null);
                              setBuilderModal({
                                mode: 'edit',
                                initialCartridge: world,
                              });
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-brass bg-void/60 px-2.5 py-1 text-xs font-medium text-muted hover:text-parchment hover:border-gold/45 transition-colors cursor-pointer"
                          >
                            <Pencil className="size-3.5" aria-hidden="true" />
                            {t.common.edit}
                          </button>
                        )}
                      </div>

                      {!builtin ? (
                        confirmingDelete ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === world.world_id}
                              onClick={() => handleDeleteWorld(world.world_id)}
                              className="inline-flex items-center gap-1 rounded-md border border-crimson/60 bg-crimson/25 px-2.5 py-1 text-xs font-semibold text-parchment hover:bg-crimson/35 disabled:opacity-50 cursor-pointer"
                            >
                              {deletingId === world.world_id
                                ? t.common.deleting
                                : t.lobby.confirmDelete}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-md border border-brass bg-void/60 px-2 py-1 text-xs text-muted hover:text-parchment cursor-pointer"
                            >
                              {t.common.cancel}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(world.world_id)}
                            className="inline-flex items-center gap-1 rounded-md border border-crimson/35 bg-crimson/10 px-2.5 py-1 text-xs font-medium text-crimson hover:bg-crimson/20 transition-colors cursor-pointer"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" />
                            {t.common.delete}
                          </button>
                        )
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {createError ? (
            <p
              role="alert"
              className="rounded-lg border border-crimson/50 bg-crimson/15 px-3.5 py-2.5 text-sm text-parchment"
            >
              {createError}
            </p>
          ) : null}

          <button
            type="button"
            onClick={handleCreateRoom}
            disabled={creating || !selectedWorldId || worldsLoading}
            className="w-full min-h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-gold px-5 py-3 text-base font-semibold text-void transition-colors hover:bg-gold-hover disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="size-4" aria-hidden="true" />
            {creating ? t.lobby.creatingRoom : t.lobby.createRoomBtn}
          </button>

          {created ? (
            <div className="grimoire-panel-featured rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-widest text-gold">
                    {t.lobby.roomReady} — {created.cartridge.title}
                  </p>
                  <p className="mt-1 font-mono text-3xl font-bold tracking-[0.22em] text-parchment">
                    {created.room.code}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCode(created.room.code)}
                  className="min-h-11 inline-flex items-center gap-2 rounded-lg border border-gold/40 bg-void/60 px-3.5 py-2 text-sm font-medium text-parchment hover:bg-elevated transition-colors cursor-pointer"
                >
                  {copied ? (
                    <>
                      <Check
                        className="size-4 text-emerald"
                        aria-hidden="true"
                      />
                      {t.lobby.copied}
                    </>
                  ) : (
                    <>
                      <Copy className="size-4 text-gold" aria-hidden="true" />
                      {t.lobby.copyCode}
                    </>
                  )}
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    setCodeInput(created.room.code);
                    void lookupRoom(created.room.code);
                    document
                      .getElementById('join-game-heading')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className="min-h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-elevated border border-gold/40 px-4 py-2.5 text-sm font-medium text-parchment hover:bg-gold/15 transition-colors cursor-pointer"
                >
                  <Users className="size-4 text-gold" aria-hidden="true" />
                  {t.lobby.joinAsPlayer}
                </button>

                <Link
                  href={`/table/${encodeURIComponent(created.room.code)}`}
                  className="min-h-11 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald/15 border border-emerald/45 px-4 py-2.5 text-sm font-medium text-parchment hover:bg-emerald/25 transition-colors"
                >
                  <Monitor className="size-4 text-emerald" aria-hidden="true" />
                  {t.lobby.openTableView}
                </Link>
              </div>
            </div>
          ) : null}
        </section>

        {/* Join Existing Game */}
        <section
          aria-labelledby="join-game-heading"
          className="grimoire-panel rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald/15 border border-emerald/35 text-emerald">
              <Dices className="size-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="join-game-heading"
                className="font-display text-xl font-semibold text-parchment"
              >
                {t.lobby.joinTitle}
              </h2>
              <p className="mt-0.5 text-sm text-muted">
                {t.lobby.joinSubtitle}
              </p>
            </div>
          </div>

          <form onSubmit={handleLookupSubmit} className="space-y-3">
            <label
              htmlFor="room-code-input"
              className="block text-sm font-medium text-parchment"
            >
              {t.lobby.roomCodeLabel}
            </label>
            <div className="flex gap-2">
              <input
                id="room-code-input"
                type="text"
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                placeholder={t.lobby.roomCodePlaceholder}
                maxLength={8}
                autoComplete="off"
                spellCheck={false}
                className="flex-1 min-h-12 rounded-lg bg-elevated border border-brass px-4 py-2.5 font-mono text-lg tracking-[0.2em] uppercase text-parchment placeholder:text-muted/60 placeholder:tracking-normal focus:border-gold focus:outline-none"
              />
              <button
                type="submit"
                disabled={lookupLoading || normalizedInputCode.length < 4}
                className="min-h-12 inline-flex items-center justify-center gap-2 rounded-lg bg-elevated border border-gold/45 px-4 py-2.5 text-sm font-semibold text-parchment hover:bg-gold/15 disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <Search className="size-4 text-gold" aria-hidden="true" />
                {lookupLoading ? t.lobby.lookingUp : t.lobby.lookupBtn}
              </button>
            </div>

            {normalizedInputCode.length >= 4 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-xs text-muted">
                  {t.lobby.tvConnectHint}
                </span>
                <Link
                  href={`/table/${encodeURIComponent(normalizedInputCode)}`}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-gold hover:text-gold-hover underline underline-offset-4"
                >
                  <Monitor className="size-4" aria-hidden="true" />
                  {t.lobby.openTableView}
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            ) : null}
          </form>

          {lookupError ? (
            <p
              role="alert"
              className="rounded-lg border border-crimson/50 bg-crimson/15 px-3.5 py-2.5 text-sm text-parchment"
            >
              {lookupError}
            </p>
          ) : null}

          {lookedUp ? (
            <div className="border-t border-brass pt-5">
              <CharacterJoinForm
                key={lookedUp.room.id}
                roomCode={lookedUp.room.code}
                cartridge={lookedUp.cartridge}
                existingPlayers={lookedUp.players}
                onJoined={(session) => {
                  router.push(`/play/${encodeURIComponent(session.roomCode)}`);
                }}
              />
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-brass bg-void/40 p-5 text-sm text-muted leading-relaxed">
              {t.lobby.joinEmptyHint}
            </div>
          )}
        </section>
      </div>

      {builderModal ? (
        <WorldBuilderModal
          mode={builderModal.mode}
          initialCartridge={builderModal.initialCartridge}
          onClose={() => setBuilderModal(null)}
          onSaved={(savedWorld, allWorlds) => {
            if (allWorlds.length > 0) {
              setWorlds(allWorlds);
            } else {
              setWorlds((prev) => {
                const exists = prev.some(
                  (w) => w.world_id === savedWorld.world_id,
                );
                return exists
                  ? prev.map((w) =>
                      w.world_id === savedWorld.world_id ? savedWorld : w,
                    )
                  : [...prev, savedWorld];
              });
            }
            setSelectedWorldId(savedWorld.world_id);
            setWorldsNotice(
              builderModal.mode === 'edit'
                ? t.lobby.savedEditNotice(savedWorld.title)
                : t.lobby.savedCreateNotice(savedWorld.title),
            );
            setBuilderModal(null);
          }}
        />
      ) : null}
    </>
  );
}
