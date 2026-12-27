import fs from 'node:fs';
import path from 'node:path';
import type { WorldCartridge } from '../../types/game.ts';
import {
  BUILTIN_WORLD_IDS,
  isBuiltinWorld,
  validateWorldCartridge,
  WORLD_ID_PATTERN,
} from './validation.ts';

const DEFAULT_WORLDS_DIR = path.join(process.cwd(), 'data', 'worlds');

export { BUILTIN_WORLD_IDS, isBuiltinWorld, validateWorldCartridge };

function resolveWorldFilePath(worldId: string, worldsDir: string): string {
  if (!WORLD_ID_PATTERN.test(worldId)) {
    throw new Error('Nieprawidłowy identyfikator scenariusza.');
  }
  const safeName = `${path.basename(worldId)}.json`;
  return path.join(worldsDir, safeName);
}

export function listWorldCartridges(worldsDir = DEFAULT_WORLDS_DIR): WorldCartridge[] {
  if (!fs.existsSync(worldsDir)) {
    return [];
  }

  const files = fs
    .readdirSync(worldsDir)
    .filter((file) => file.endsWith('.json'))
    .sort();

  const cartridges: WorldCartridge[] = [];

  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(worldsDir, file), 'utf-8');
      const parsed = JSON.parse(raw) as WorldCartridge;
      if (parsed && typeof parsed.world_id === 'string' && parsed.world_id.length > 0) {
        cartridges.push(parsed);
      }
    } catch {
      // Skip malformed cartridge files so one bad JSON does not break all worlds.
    }
  }

  // Keep built-in worlds first, then sort custom worlds alphabetically by title.
  return cartridges.sort((a, b) => {
    const aBuiltin = isBuiltinWorld(a.world_id) ? 0 : 1;
    const bBuiltin = isBuiltinWorld(b.world_id) ? 0 : 1;
    if (aBuiltin !== bBuiltin) return aBuiltin - bBuiltin;
    return a.title.localeCompare(b.title, 'pl');
  });
}

export function getWorldCartridge(
  worldId: string,
  worldsDir = DEFAULT_WORLDS_DIR
): WorldCartridge | null {
  const trimmed = worldId.trim();
  if (!trimmed) return null;

  if (WORLD_ID_PATTERN.test(trimmed)) {
    const directPath = resolveWorldFilePath(trimmed, worldsDir);
    if (fs.existsSync(directPath)) {
      try {
        const raw = fs.readFileSync(directPath, 'utf-8');
        const parsed = JSON.parse(raw) as WorldCartridge;
        if (parsed && parsed.world_id === trimmed) {
          return parsed;
        }
      } catch {
        // Fall through to full scan if malformed.
      }
    }
  }

  return listWorldCartridges(worldsDir).find((world) => world.world_id === trimmed) ?? null;
}

export type SaveWorldResult =
  | { status: 'saved'; cartridge: WorldCartridge }
  | { status: 'builtin_protected' }
  | { status: 'exists' }
  | { status: 'invalid'; errors: string[] };

export function saveCustomWorldCartridge(
  raw: unknown,
  options: { overwrite?: boolean; worldsDir?: string } = {}
): SaveWorldResult {
  const { overwrite = false, worldsDir = DEFAULT_WORLDS_DIR } = options;
  const validation = validateWorldCartridge(raw);
  if (!validation.ok) {
    return { status: 'invalid', errors: validation.errors };
  }

  const cartridge = validation.cartridge;
  if (isBuiltinWorld(cartridge.world_id)) {
    return { status: 'builtin_protected' };
  }

  const filePath = resolveWorldFilePath(cartridge.world_id, worldsDir);
  if (!overwrite && fs.existsSync(filePath)) {
    return { status: 'exists' };
  }

  fs.mkdirSync(worldsDir, { recursive: true });
  fs.writeFileSync(filePath, `${JSON.stringify(cartridge, null, 2)}\n`, 'utf-8');

  return { status: 'saved', cartridge };
}

export type DeleteWorldResult =
  | { status: 'deleted'; worldId: string }
  | { status: 'builtin_protected' }
  | { status: 'invalid' }
  | { status: 'not_found' };

export function deleteCustomWorldCartridge(
  worldId: string,
  worldsDir = DEFAULT_WORLDS_DIR
): DeleteWorldResult {
  const trimmed = worldId.trim();
  if (!WORLD_ID_PATTERN.test(trimmed)) {
    return { status: 'invalid' };
  }
  if (isBuiltinWorld(trimmed)) {
    return { status: 'builtin_protected' };
  }

  const filePath = resolveWorldFilePath(trimmed, worldsDir);
  if (!fs.existsSync(filePath)) {
    return { status: 'not_found' };
  }

  fs.unlinkSync(filePath);
  return { status: 'deleted', worldId: trimmed };
}
