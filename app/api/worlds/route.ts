import { NextResponse } from 'next/server';
import {
  BUILTIN_WORLD_IDS,
  listWorldCartridges,
  saveCustomWorldCartridge,
} from '@/lib/worlds/registry';

export async function GET() {
  try {
    return NextResponse.json({
      worlds: listWorldCartridges(),
      builtinIds: Array.from(BUILTIN_WORLD_IDS),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Nie udało się wczytać scenariuszy.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const rawCartridge =
      body && typeof body === 'object' && 'cartridge' in body ? body.cartridge : body;
    const overwrite = Boolean(
      body && typeof body === 'object' && 'overwrite' in body ? body.overwrite : false
    );

    const result = saveCustomWorldCartridge(rawCartridge, { overwrite });

    if (result.status === 'invalid') {
      return NextResponse.json(
        {
          error: result.errors[0] ?? 'Nieprawidłowy format scenariusza.',
          errors: result.errors,
        },
        { status: 400 }
      );
    }

    if (result.status === 'builtin_protected') {
      return NextResponse.json(
        {
          error:
            'Nie można nadpisać domyślnego scenariusza. Zmień identyfikator (world_id), aby zapisać kopię.',
        },
        { status: 403 }
      );
    }

    if (result.status === 'exists') {
      return NextResponse.json(
        {
          error:
            'Scenariusz o takim identyfikatorze już istnieje. Zmień ID lub użyj opcji edycji.',
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      {
        world: result.cartridge,
        worlds: listWorldCartridges(),
        builtinIds: Array.from(BUILTIN_WORLD_IDS),
      },
      { status: 201 }
    );
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Nie udało się zapisać scenariusza.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
