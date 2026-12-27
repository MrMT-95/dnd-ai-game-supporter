'use client';

import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  MapPin,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '@/components/language-provider';
import {
  createDefaultWorldDraft,
  DEFAULT_ORACLE_ACTIONS,
  DEFAULT_ORACLE_EVENT_FOCUS,
  DEFAULT_ORACLE_THEMES,
  isBuiltinWorld,
  slugifyEntityId,
  slugifyWorldId,
  validateWorldCartridge,
} from '@/lib/worlds/validation';
import type {
  CartridgeCharacter,
  MiniRole,
  PhysicalMini,
  PhysicalTile,
  WorldCartridge,
} from '@/types/game';

type EditorTab = 'scene' | 'characters' | 'tiles' | 'minis' | 'oracle';

interface WorldBuilderModalProps {
  mode: 'create' | 'edit';
  initialCartridge?: WorldCartridge;
  onClose: () => void;
  onSaved: (savedWorld: WorldCartridge, allWorlds: WorldCartridge[]) => void;
}

function linesToList(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function listToLines(items: string[]): string {
  return items.join('\n');
}

function commaToList(text: string): string[] {
  return text
    .split(',')
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function cloneCartridge(source: WorldCartridge): WorldCartridge {
  return {
    ...source,
    characters: source.characters.map((c) => ({ ...c, skills: [...c.skills] })),
    physical_tiles: source.physical_tiles.map((t) => ({ ...t })),
    physical_minis: source.physical_minis.map((m) => ({ ...m })),
    oracle_tables: {
      actions: [...source.oracle_tables.actions],
      themes: [...source.oracle_tables.themes],
      random_event_focus: [...source.oracle_tables.random_event_focus],
    },
    starting_scene: {
      ...source.starting_scene,
      initial_minis: [...source.starting_scene.initial_minis],
      initial_threads: [...source.starting_scene.initial_threads],
    },
  };
}

export function WorldBuilderModal({
  mode,
  initialCartridge,
  onClose,
  onSaved,
}: WorldBuilderModalProps) {
  const { t } = useLanguage();
  const roleLabels: Record<MiniRole, string> = {
    player: t.builder.rolePlayer,
    npc: t.builder.roleNpc,
    enemy: t.builder.roleEnemy,
  };
  const [draft, setDraft] = useState<WorldCartridge>(() =>
    initialCartridge ? cloneCartridge(initialCartridge) : createDefaultWorldDraft()
  );
  const [idManuallyEdited, setIdManuallyEdited] = useState(mode === 'edit');
  const [activeTab, setActiveTab] = useState<EditorTab>('scene');
  const [threadsText, setThreadsText] = useState(() =>
    listToLines(
      (initialCartridge ?? createDefaultWorldDraft()).starting_scene.initial_threads
    )
  );
  const [actionsText, setActionsText] = useState(() =>
    listToLines(
      (initialCartridge ?? createDefaultWorldDraft()).oracle_tables.actions
    )
  );
  const [themesText, setThemesText] = useState(() =>
    listToLines(
      (initialCartridge ?? createDefaultWorldDraft()).oracle_tables.themes
    )
  );
  const [focusText, setFocusText] = useState(() =>
    listToLines(
      (initialCartridge ?? createDefaultWorldDraft()).oracle_tables
        .random_event_focus
    )
  );
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [importNote, setImportNote] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  function buildFinalCartridge(): WorldCartridge {
    return {
      ...draft,
      oracle_tables: {
        actions: linesToList(actionsText),
        themes: linesToList(themesText),
        random_event_focus: linesToList(focusText),
      },
      starting_scene: {
        ...draft.starting_scene,
        initial_threads: linesToList(threadsText),
      },
    };
  }

  function handleTitleChange(nextTitle: string) {
    setDraft((prev) => ({
      ...prev,
      title: nextTitle,
      world_id:
        mode === 'create' && !idManuallyEdited
          ? slugifyWorldId(nextTitle)
          : prev.world_id,
    }));
  }

  function toggleInitialMini(miniId: string) {
    setDraft((prev) => {
      const current = prev.starting_scene.initial_minis;
      const exists = current.includes(miniId);
      const nextMinis = exists
        ? current.filter((id) => id !== miniId)
        : [...current, miniId];
      return {
        ...prev,
        starting_scene: {
          ...prev.starting_scene,
          initial_minis: nextMinis,
        },
      };
    });
  }

  // Characters handlers
  function updateCharacter(
    index: number,
    patch: Partial<CartridgeCharacter>
  ) {
    setDraft((prev) => {
      const next = prev.characters.map((ch, i) =>
        i === index ? { ...ch, ...patch } : ch
      );
      return { ...prev, characters: next };
    });
  }

  function addCharacter() {
    setDraft((prev) => {
      const num = prev.characters.length + 1;
      return {
        ...prev,
        characters: [
          ...prev.characters,
          {
            id: `CHAR_BOHATER_${num}`,
            name: `Bohater ${num}`,
            archetype: 'Poszukiwacz przygód',
            max_hp: 20,
            ac: 13,
            skills: ['Walka (+3)', 'Spostrzegawczość (+2)'],
            bio: '',
          },
        ],
      };
    });
  }

  function removeCharacter(index: number) {
    setDraft((prev) => ({
      ...prev,
      characters: prev.characters.filter((_, i) => i !== index),
    }));
  }

  // Tiles handlers
  function updateTile(index: number, patch: Partial<PhysicalTile>) {
    setDraft((prev) => {
      const oldId = prev.physical_tiles[index]?.id;
      const nextTiles = prev.physical_tiles.map((tile, i) =>
        i === index ? { ...tile, ...patch } : tile
      );
      const newId = nextTiles[index]?.id;
      const nextInitialTile =
        oldId && newId && prev.starting_scene.initial_tile === oldId
          ? newId
          : prev.starting_scene.initial_tile;

      return {
        ...prev,
        physical_tiles: nextTiles,
        starting_scene: {
          ...prev.starting_scene,
          initial_tile: nextInitialTile,
        },
      };
    });
  }

  function addTile() {
    setDraft((prev) => {
      const num = prev.physical_tiles.length + 1;
      const newId = `TILE_LOKACJA_${num}`;
      return {
        ...prev,
        physical_tiles: [
          ...prev.physical_tiles,
          {
            id: newId,
            name: `Lokacja ${num}`,
            description: '',
          },
        ],
        starting_scene: {
          ...prev.starting_scene,
          initial_tile: prev.starting_scene.initial_tile || newId,
        },
      };
    });
  }

  function removeTile(index: number) {
    setDraft((prev) => {
      const removedId = prev.physical_tiles[index]?.id;
      const nextTiles = prev.physical_tiles.filter((_, i) => i !== index);
      const nextInitialTile =
        prev.starting_scene.initial_tile === removedId
          ? nextTiles[0]?.id ?? ''
          : prev.starting_scene.initial_tile;
      return {
        ...prev,
        physical_tiles: nextTiles,
        starting_scene: {
          ...prev.starting_scene,
          initial_tile: nextInitialTile,
        },
      };
    });
  }

  // Minis handlers
  function updateMini(index: number, patch: Partial<PhysicalMini>) {
    setDraft((prev) => {
      const oldId = prev.physical_minis[index]?.id;
      const nextMinis = prev.physical_minis.map((mini, i) =>
        i === index ? { ...mini, ...patch } : mini
      );
      const newId = nextMinis[index]?.id;
      const nextInitialMinis =
        oldId && newId && oldId !== newId
          ? prev.starting_scene.initial_minis.map((id) =>
              id === oldId ? newId : id
            )
          : prev.starting_scene.initial_minis;

      return {
        ...prev,
        physical_minis: nextMinis,
        starting_scene: {
          ...prev.starting_scene,
          initial_minis: nextInitialMinis,
        },
      };
    });
  }

  function addMini() {
    setDraft((prev) => {
      const num = prev.physical_minis.length + 1;
      return {
        ...prev,
        physical_minis: [
          ...prev.physical_minis,
          {
            id: `MINI_${num}`,
            name: `Figurka ${num}`,
            role: 'npc',
          },
        ],
      };
    });
  }

  function removeMini(index: number) {
    setDraft((prev) => {
      const removedId = prev.physical_minis[index]?.id;
      const nextMinis = prev.physical_minis.filter((_, i) => i !== index);
      return {
        ...prev,
        physical_minis: nextMinis,
        starting_scene: {
          ...prev.starting_scene,
          initial_minis: prev.starting_scene.initial_minis.filter(
            (id) => id !== removedId
          ),
        },
      };
    });
  }

  async function handleImportJsonFile(
    event: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrors([]);
    setImportNote(null);

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<WorldCartridge>;
      const base = createDefaultWorldDraft();

      const nextWorldId =
        typeof parsed.world_id === 'string' && parsed.world_id.trim()
          ? isBuiltinWorld(parsed.world_id.trim()) && mode === 'create'
            ? `${slugifyWorldId(parsed.world_id)}_kopia`
            : slugifyWorldId(parsed.world_id)
          : slugifyWorldId(
              typeof parsed.title === 'string' ? parsed.title : file.name.replace(/\.json$/i, '')
            );

      const merged: WorldCartridge = {
        world_id: mode === 'edit' ? draft.world_id : nextWorldId,
        title: typeof parsed.title === 'string' ? parsed.title : base.title,
        system_rules:
          typeof parsed.system_rules === 'string'
            ? parsed.system_rules
            : base.system_rules,
        initial_chaos_factor:
          typeof parsed.initial_chaos_factor === 'number'
            ? Math.max(1, Math.min(9, Math.round(parsed.initial_chaos_factor)))
            : base.initial_chaos_factor,
        characters: Array.isArray(parsed.characters)
          ? parsed.characters
          : base.characters,
        physical_tiles: Array.isArray(parsed.physical_tiles)
          ? parsed.physical_tiles
          : base.physical_tiles,
        physical_minis: Array.isArray(parsed.physical_minis)
          ? parsed.physical_minis
          : base.physical_minis,
        oracle_tables: {
          actions: Array.isArray(parsed.oracle_tables?.actions)
            ? parsed.oracle_tables.actions
            : base.oracle_tables.actions,
          themes: Array.isArray(parsed.oracle_tables?.themes)
            ? parsed.oracle_tables.themes
            : base.oracle_tables.themes,
          random_event_focus: Array.isArray(
            parsed.oracle_tables?.random_event_focus
          )
            ? parsed.oracle_tables.random_event_focus
            : base.oracle_tables.random_event_focus,
        },
        starting_scene: {
          narration:
            typeof parsed.starting_scene?.narration === 'string'
              ? parsed.starting_scene.narration
              : base.starting_scene.narration,
          initial_tile:
            typeof parsed.starting_scene?.initial_tile === 'string'
              ? parsed.starting_scene.initial_tile
              : Array.isArray(parsed.physical_tiles) && parsed.physical_tiles[0]?.id
                ? parsed.physical_tiles[0].id
                : base.starting_scene.initial_tile,
          initial_minis: Array.isArray(parsed.starting_scene?.initial_minis)
            ? parsed.starting_scene.initial_minis
            : [],
          initial_threads: Array.isArray(parsed.starting_scene?.initial_threads)
            ? parsed.starting_scene.initial_threads
            : [],
        },
      };

      setDraft(merged);
      setIdManuallyEdited(true);
      setThreadsText(listToLines(merged.starting_scene.initial_threads));
      setActionsText(listToLines(merged.oracle_tables.actions));
      setThemesText(listToLines(merged.oracle_tables.themes));
      setFocusText(listToLines(merged.oracle_tables.random_event_focus));
      setImportNote(t.builder.importedNotice(file.name));
    } catch {
      setErrors([t.builder.importParseError]);
    }
  }

  function handleExportDraft() {
    try {
      const cartridge = buildFinalCartridge();
      const blob = new Blob([`${JSON.stringify(cartridge, null, 2)}\n`], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${slugifyWorldId(cartridge.world_id || cartridge.title)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setErrors([t.builder.exportError]);
    }
  }

  async function handleSave() {
    setErrors([]);
    setImportNote(null);

    const candidate = buildFinalCartridge();
    const validation = validateWorldCartridge(candidate);
    if (!validation.ok) {
      setErrors(validation.errors);
      return;
    }

    if (isBuiltinWorld(validation.cartridge.world_id)) {
      setErrors([t.builder.builtinOverwriteError]);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/worlds', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cartridge: validation.cartridge,
          overwrite: mode === 'edit',
        }),
      });
      const data = (await res.json()) as {
        world?: WorldCartridge;
        worlds?: WorldCartridge[];
        error?: string;
        errors?: string[];
      };
      if (!res.ok || !data.world) {
        setErrors(
          Array.isArray(data.errors) && data.errors.length > 0
            ? data.errors
            : [data.error ?? 'Nie udało się zapisać scenariusza.']
        );
        return;
      }

      onSaved(data.world, Array.isArray(data.worlds) ? data.worlds : []);
    } catch {
      setErrors(['Błąd połączenia z serwerem podczas zapisywania scenariusza.']);
    } finally {
      setSaving(false);
    }
  }

  const tabs: {
    id: EditorTab;
    label: string;
    count?: number;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'scene',
      label: t.builder.tabScene,
      icon: <BookOpen className="size-4" aria-hidden="true" />,
    },
    {
      id: 'characters',
      label: t.builder.tabCharacters,
      count: draft.characters.length,
      icon: <Users className="size-4" aria-hidden="true" />,
    },
    {
      id: 'tiles',
      label: t.builder.tabTiles,
      count: draft.physical_tiles.length,
      icon: <MapPin className="size-4" aria-hidden="true" />,
    },
    {
      id: 'minis',
      label: t.builder.tabMinis,
      count: draft.physical_minis.length,
      icon: <Plus className="size-4" aria-hidden="true" />,
    },
    {
      id: 'oracle',
      label: t.builder.tabOracle,
      icon: <Sparkles className="size-4" aria-hidden="true" />,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-6 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="world-builder-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="grimoire-panel-featured flex max-h-[92dvh] w-full max-w-4xl flex-col rounded-2xl overflow-hidden">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-brass px-5 py-4 bg-surface/95">
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-gold">
              {t.builder.eyebrow}
            </p>
            <h2
              id="world-builder-title"
              className="font-display text-xl font-bold text-parchment"
            >
              {mode === 'edit'
                ? t.builder.titleEdit(draft.title || draft.world_id)
                : t.builder.titleCreate}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportJsonFile}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-brass bg-elevated px-3 py-1.5 text-xs sm:text-sm font-medium text-parchment hover:border-gold/50 transition-colors cursor-pointer"
            >
              <Upload className="size-4 text-gold" aria-hidden="true" />
              {t.builder.loadJson}
            </button>

            <button
              type="button"
              onClick={handleExportDraft}
              className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-brass bg-elevated px-3 py-1.5 text-xs sm:text-sm font-medium text-parchment hover:border-gold/50 transition-colors cursor-pointer"
            >
              <Download className="size-4 text-gold" aria-hidden="true" />
              {t.builder.downloadJson}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={t.builder.closeAria}
              className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-lg border border-brass bg-void/60 text-muted hover:text-parchment hover:border-gold/50 transition-colors cursor-pointer"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Tabs */}
        <nav
          aria-label={t.builder.tabsAria}
          className="flex flex-wrap gap-1.5 border-b border-brass bg-void/60 px-5 py-2.5"
        >
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-10 inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-gold/20 border border-gold/50 text-gold'
                    : 'border border-transparent text-muted hover:text-parchment hover:bg-elevated/70'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
                {typeof tab.count === 'number' ? (
                  <span className="rounded bg-void/70 px-1.5 py-0.5 font-mono text-xs text-parchment">
                    {tab.count}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {importNote ? (
            <div className="rounded-xl border border-emerald/45 bg-emerald/15 px-4 py-3 text-sm text-parchment">
              {importNote}
            </div>
          ) : null}

          {activeTab === 'scene' ? (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="wb-title"
                    className="block text-sm font-medium text-parchment"
                  >
                    {t.builder.scenarioTitle}
                  </label>
                  <input
                    id="wb-title"
                    type="text"
                    value={draft.title}
                    onChange={(e) => handleTitleChange(e.target.value)}
                    placeholder={t.builder.scenarioTitlePlaceholder}
                    className="w-full min-h-11 rounded-lg bg-elevated border border-brass px-3.5 py-2 text-sm text-parchment focus:border-gold focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-[1fr_110px] gap-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="wb-id"
                      className="block text-sm font-medium text-parchment"
                    >
                      {t.builder.scenarioId}
                    </label>
                    <input
                      id="wb-id"
                      type="text"
                      value={draft.world_id}
                      disabled={mode === 'edit'}
                      onChange={(e) => {
                        setIdManuallyEdited(true);
                        setDraft((prev) => ({
                          ...prev,
                          world_id: e.target.value.toLowerCase(),
                        }));
                      }}
                      placeholder={t.builder.scenarioIdPlaceholder}
                      className="w-full min-h-11 rounded-lg bg-elevated border border-brass px-3.5 py-2 font-mono text-sm text-parchment disabled:opacity-60 focus:border-gold focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="wb-chaos"
                      className="block text-sm font-medium text-parchment"
                    >
                      {t.builder.chaosLabel}
                    </label>
                    <input
                      id="wb-chaos"
                      type="number"
                      min={1}
                      max={9}
                      value={draft.initial_chaos_factor}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          initial_chaos_factor: Math.max(
                            1,
                            Math.min(9, Number(e.target.value) || 5)
                          ),
                        }))
                      }
                      className="w-full min-h-11 rounded-lg bg-elevated border border-brass px-3 py-2 font-mono text-sm text-parchment focus:border-gold focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="wb-rules"
                  className="block text-sm font-medium text-parchment"
                >
                  {t.builder.rulesLabel}
                </label>
                <textarea
                  id="wb-rules"
                  rows={3}
                  value={draft.system_rules}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      system_rules: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg bg-elevated border border-brass px-3.5 py-2.5 text-sm text-parchment leading-relaxed focus:border-gold focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="wb-narration"
                  className="block text-sm font-medium text-parchment"
                >
                  {t.builder.narrationLabel}
                </label>
                <textarea
                  id="wb-narration"
                  rows={5}
                  value={draft.starting_scene.narration}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      starting_scene: {
                        ...prev.starting_scene,
                        narration: e.target.value,
                      },
                    }))
                  }
                  className="w-full rounded-lg bg-elevated border border-brass px-3.5 py-2.5 text-sm text-parchment leading-relaxed focus:border-gold focus:outline-none"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="wb-initial-tile"
                    className="block text-sm font-medium text-parchment"
                  >
                    {t.builder.initialTileLabel}
                  </label>
                  <select
                    id="wb-initial-tile"
                    value={draft.starting_scene.initial_tile}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        starting_scene: {
                          ...prev.starting_scene,
                          initial_tile: e.target.value,
                        },
                      }))
                    }
                    className="w-full min-h-11 rounded-lg bg-elevated border border-brass px-3.5 py-2 text-sm text-parchment focus:border-gold focus:outline-none"
                  >
                    {draft.physical_tiles.map((tile) => (
                      <option key={tile.id} value={tile.id}>
                        {tile.name} ({tile.id})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-parchment">
                    {t.builder.initialMinisLabel}
                  </span>
                  <div className="flex flex-wrap gap-2 rounded-lg border border-brass bg-void/50 p-2.5 min-h-11">
                    {draft.physical_minis.length === 0 ? (
                      <span className="text-xs text-muted">
                        {t.builder.noMinisHint}
                      </span>
                    ) : (
                      draft.physical_minis.map((mini) => {
                        const selected =
                          draft.starting_scene.initial_minis.includes(mini.id);
                        return (
                          <button
                            key={mini.id}
                            type="button"
                            onClick={() => toggleInitialMini(mini.id)}
                            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                              selected
                                ? 'border-emerald/60 bg-emerald/20 text-parchment'
                                : 'border-brass bg-elevated text-muted hover:text-parchment'
                            }`}
                          >
                            {mini.name}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="wb-threads"
                  className="block text-sm font-medium text-parchment"
                >
                  {t.builder.threadsLabel}
                </label>
                <textarea
                  id="wb-threads"
                  rows={3}
                  value={threadsText}
                  onChange={(e) => setThreadsText(e.target.value)}
                  placeholder={t.builder.threadsPlaceholder}
                  className="w-full rounded-lg bg-elevated border border-brass px-3.5 py-2.5 text-sm text-parchment leading-relaxed focus:border-gold focus:outline-none"
                />
              </div>
            </div>
          ) : null}

          {activeTab === 'characters' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted">
                  {t.builder.charactersIntro}
                </p>
                <button
                  type="button"
                  onClick={addCharacter}
                  className="min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-gold/20 border border-gold/50 px-3.5 py-2 text-sm font-semibold text-gold hover:bg-gold/30 transition-colors cursor-pointer"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {t.builder.addCharacter}
                </button>
              </div>

              {draft.characters.map((ch, index) => (
                <div
                  key={`${index}-${ch.id}`}
                  className="rounded-xl border border-brass bg-void/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-wider text-gold">
                      {t.builder.characterNum(index + 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeCharacter(index)}
                      disabled={draft.characters.length <= 1}
                      className="inline-flex items-center gap-1 rounded-md border border-crimson/40 bg-crimson/10 px-2.5 py-1 text-xs font-medium text-crimson hover:bg-crimson/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      {t.common.delete}
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <label className="space-y-1 text-xs text-muted">
                      <span>{t.builder.charName}</span>
                      <input
                        type="text"
                        value={ch.name}
                        onChange={(e) => {
                          const name = e.target.value;
                          updateCharacter(index, {
                            name,
                            id:
                              ch.id.startsWith('CHAR_BOHATER_') || !ch.id
                                ? slugifyEntityId('CHAR', name, index + 1)
                                : ch.id,
                          });
                        }}
                        className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 text-sm text-parchment focus:border-gold focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1 text-xs text-muted">
                      <span>{t.builder.charArchetype}</span>
                      <input
                        type="text"
                        value={ch.archetype}
                        onChange={(e) =>
                          updateCharacter(index, { archetype: e.target.value })
                        }
                        className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 text-sm text-parchment focus:border-gold focus:outline-none"
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1 text-xs text-muted">
                        <span>{t.builder.charMaxHp}</span>
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={ch.max_hp}
                          onChange={(e) =>
                            updateCharacter(index, {
                              max_hp: Math.max(1, Number(e.target.value) || 10),
                            })
                          }
                          className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 font-mono text-sm text-parchment focus:border-gold focus:outline-none"
                        />
                      </label>
                      <label className="space-y-1 text-xs text-muted">
                        <span>{t.builder.charAc}</span>
                        <input
                          type="number"
                          min={1}
                          max={40}
                          value={ch.ac}
                          onChange={(e) =>
                            updateCharacter(index, {
                              ac: Math.max(1, Number(e.target.value) || 10),
                            })
                          }
                          className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 font-mono text-sm text-parchment focus:border-gold focus:outline-none"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs text-muted">
                      <span>{t.builder.charSkills}</span>
                      <input
                        type="text"
                        value={ch.skills.join(', ')}
                        onChange={(e) =>
                          updateCharacter(index, {
                            skills: commaToList(e.target.value),
                          })
                        }
                        placeholder={t.builder.charSkillsPlaceholder}
                        className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 text-sm text-parchment focus:border-gold focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1 text-xs text-muted">
                      <span>{t.builder.charId}</span>
                      <input
                        type="text"
                        value={ch.id}
                        onChange={(e) =>
                          updateCharacter(index, {
                            id: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 font-mono text-sm text-parchment focus:border-gold focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs text-muted">
                    <span>{t.builder.charBio}</span>
                    <textarea
                      rows={2}
                      value={ch.bio}
                      onChange={(e) =>
                        updateCharacter(index, { bio: e.target.value })
                      }
                      className="w-full rounded-lg bg-elevated border border-brass px-3 py-2 text-sm text-parchment focus:border-gold focus:outline-none"
                    />
                  </label>
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === 'tiles' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted">
                  {t.builder.tilesIntro}
                </p>
                <button
                  type="button"
                  onClick={addTile}
                  className="min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-gold/20 border border-gold/50 px-3.5 py-2 text-sm font-semibold text-gold hover:bg-gold/30 transition-colors cursor-pointer"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {t.builder.addTile}
                </button>
              </div>

              {draft.physical_tiles.map((tile, index) => (
                <div
                  key={`${index}-${tile.id}`}
                  className="rounded-xl border border-brass bg-void/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs uppercase tracking-wider text-gold">
                      {t.builder.tileNum(index + 1)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeTile(index)}
                      disabled={draft.physical_tiles.length <= 1}
                      className="inline-flex items-center gap-1 rounded-md border border-crimson/40 bg-crimson/10 px-2.5 py-1 text-xs font-medium text-crimson hover:bg-crimson/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      {t.common.delete}
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs text-muted">
                      <span>{t.builder.tileName}</span>
                      <input
                        type="text"
                        value={tile.name}
                        onChange={(e) => {
                          const name = e.target.value;
                          updateTile(index, {
                            name,
                            id:
                              tile.id.startsWith('TILE_LOKACJA_') || !tile.id
                                ? slugifyEntityId('TILE', name, index + 1)
                                : tile.id,
                          });
                        }}
                        className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 text-sm text-parchment focus:border-gold focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1 text-xs text-muted">
                      <span>{t.builder.tileId}</span>
                      <input
                        type="text"
                        value={tile.id}
                        onChange={(e) =>
                          updateTile(index, {
                            id: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 font-mono text-sm text-parchment focus:border-gold focus:outline-none"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs text-muted">
                    <span>{t.builder.tileDescription}</span>
                    <textarea
                      rows={2}
                      value={tile.description}
                      onChange={(e) =>
                        updateTile(index, { description: e.target.value })
                      }
                      className="w-full rounded-lg bg-elevated border border-brass px-3 py-2 text-sm text-parchment focus:border-gold focus:outline-none"
                    />
                  </label>
                </div>
              ))}
            </div>
          ) : null}

          {activeTab === 'minis' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted">
                  {t.builder.minisIntro}
                </p>
                <button
                  type="button"
                  onClick={addMini}
                  className="min-h-10 inline-flex items-center gap-1.5 rounded-lg bg-gold/20 border border-gold/50 px-3.5 py-2 text-sm font-semibold text-gold hover:bg-gold/30 transition-colors cursor-pointer"
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {t.builder.addMini}
                </button>
              </div>

              <div className="space-y-3">
                {draft.physical_minis.map((mini, index) => (
                  <div
                    key={`${index}-${mini.id}`}
                    className="grid gap-3 sm:grid-cols-[1fr_1fr_130px_auto] sm:items-end rounded-xl border border-brass bg-void/50 p-3.5"
                  >
                    <label className="space-y-1 text-xs text-muted">
                      <span>{t.builder.miniName}</span>
                      <input
                        type="text"
                        value={mini.name}
                        onChange={(e) => {
                          const name = e.target.value;
                          updateMini(index, {
                            name,
                            id:
                              mini.id.startsWith('MINI_') || !mini.id
                                ? slugifyEntityId(
                                    mini.role.toUpperCase(),
                                    name,
                                    index + 1
                                  )
                                : mini.id,
                          });
                        }}
                        className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 text-sm text-parchment focus:border-gold focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1 text-xs text-muted">
                      <span>{t.builder.miniId}</span>
                      <input
                        type="text"
                        value={mini.id}
                        onChange={(e) =>
                          updateMini(index, {
                            id: e.target.value.toUpperCase(),
                          })
                        }
                        className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 font-mono text-sm text-parchment focus:border-gold focus:outline-none"
                      />
                    </label>

                    <label className="space-y-1 text-xs text-muted">
                      <span>{t.builder.miniRole}</span>
                      <select
                        value={mini.role}
                        onChange={(e) =>
                          updateMini(index, {
                            role: e.target.value as MiniRole,
                          })
                        }
                        className="w-full min-h-10 rounded-lg bg-elevated border border-brass px-3 py-1.5 text-sm text-parchment focus:border-gold focus:outline-none"
                      >
                        {(['player', 'npc', 'enemy'] as MiniRole[]).map(
                          (role) => (
                            <option key={role} value={role}>
                              {roleLabels[role]}
                            </option>
                          )
                        )}
                      </select>
                    </label>

                    <button
                      type="button"
                      onClick={() => removeMini(index)}
                      disabled={draft.physical_minis.length <= 1}
                      aria-label={`${t.common.delete} ${mini.name}`}
                      className="min-h-10 inline-flex items-center justify-center rounded-lg border border-crimson/40 bg-crimson/10 px-3 text-crimson hover:bg-crimson/20 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {activeTab === 'oracle' ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted">
                  {t.builder.oracleIntro}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setActionsText(listToLines(DEFAULT_ORACLE_ACTIONS));
                    setThemesText(listToLines(DEFAULT_ORACLE_THEMES));
                    setFocusText(listToLines(DEFAULT_ORACLE_EVENT_FOCUS));
                  }}
                  className="min-h-10 inline-flex items-center gap-1.5 rounded-lg border border-brass bg-elevated px-3 py-1.5 text-xs font-medium text-parchment hover:border-gold/50 transition-colors cursor-pointer"
                >
                  <RotateCcw className="size-3.5 text-gold" aria-hidden="true" />
                  {t.builder.restoreDefaults}
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <label className="space-y-1.5 text-xs text-muted">
                  <span className="text-sm font-medium text-parchment">
                    {t.builder.oracleActions}
                  </span>
                  <textarea
                    rows={10}
                    value={actionsText}
                    onChange={(e) => setActionsText(e.target.value)}
                    className="w-full rounded-lg bg-elevated border border-brass px-3 py-2 text-sm text-parchment leading-relaxed focus:border-gold focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs text-muted">
                  <span className="text-sm font-medium text-parchment">
                    {t.builder.oracleThemes}
                  </span>
                  <textarea
                    rows={10}
                    value={themesText}
                    onChange={(e) => setThemesText(e.target.value)}
                    className="w-full rounded-lg bg-elevated border border-brass px-3 py-2 text-sm text-parchment leading-relaxed focus:border-gold focus:outline-none"
                  />
                </label>

                <label className="space-y-1.5 text-xs text-muted">
                  <span className="text-sm font-medium text-parchment">
                    {t.builder.oracleFocus}
                  </span>
                  <textarea
                    rows={10}
                    value={focusText}
                    onChange={(e) => setFocusText(e.target.value)}
                    className="w-full rounded-lg bg-elevated border border-brass px-3 py-2 text-sm text-parchment leading-relaxed focus:border-gold focus:outline-none"
                  />
                </label>
              </div>
            </div>
          ) : null}

          {errors.length > 0 ? (
            <div
              role="alert"
              className="rounded-xl border border-crimson/55 bg-crimson/15 p-4 space-y-1 text-sm text-parchment"
            >
              <p className="font-semibold text-crimson">
                {t.builder.fixErrorsHeading}
              </p>
              <ul className="list-disc pl-5 space-y-0.5">
                {errors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-end gap-3 border-t border-brass bg-surface/95 px-5 py-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 rounded-lg border border-brass bg-void/60 px-4 py-2 text-sm font-medium text-parchment hover:border-gold/50 transition-colors cursor-pointer"
          >
            {t.common.cancel}
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="min-h-11 inline-flex items-center gap-2 rounded-lg bg-gold px-5 py-2 text-sm font-semibold text-void hover:bg-gold-hover disabled:opacity-60 disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <Save className="size-4" aria-hidden="true" />
            {saving
              ? t.builder.saving
              : mode === 'edit'
                ? t.builder.saveChanges
                : t.builder.saveScenario}
          </button>
        </footer>
      </div>
    </div>
  );
}
