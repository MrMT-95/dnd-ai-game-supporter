import { NextResponse } from 'next/server';
import { getLocalStore } from '@/lib/db/localStore';
import {
  BUILTIN_WORLD_IDS,
  deleteCustomWorldCartridge,
  listWorldCartridges,
} from '@/lib/worlds/registry';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ worldId: string }> }
) {
  try {
    const { worldId } = await context.params;

    if (getLocalStore().hasRoomsForWorld(worldId.trim())) {
      return NextResponse.json(
        {
          error:
            'Nie można usunąć scenariusza, ponieważ jest używany przez istniejący pokój gry.',
        },
        { status: 409 }
      );
    }

    const result = deleteCustomWorldCartridge(worldId);

    if (result.status === 'invalid') {
      return NextResponse.json(
        { error: 'Nieprawidłowy identyfikator scenariusza.' },
        { status: 400 }
      );
    }

    if (result.status === 'builtin_protected') {
      return NextResponse.json(
        { error: 'Nie można usunąć wbudowanego scenariusza domyślnego.' },
        { status: 403 }
      );
    }

    if (result.status === 'not_found') {
      return NextResponse.json(
        { error: 'Nie znaleziono wskazanego scenariusza.' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      deleted: result.worldId,
      worlds: listWorldCartridges(),
      builtinIds: Array.from(BUILTIN_WORLD_IDS),
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Nie udało się usunąć scenariusza.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
