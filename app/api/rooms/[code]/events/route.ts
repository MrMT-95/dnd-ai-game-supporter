import { NextResponse } from 'next/server';
import { getLocalStore } from '@/lib/db/localStore';
import { subscribeRoomUpdates } from '@/lib/realtime/roomEvents';

export async function GET(
  request: Request,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const store = getLocalStore();
  const room = store.getRoomByCode(code);

  if (!room) {
    return NextResponse.json({ error: 'Pokój nie istnieje.' }, { status: 404 });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;

      const send = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      // Initial handshake so EventSource transitions to OPEN immediately.
      send(`event: connected\ndata: ${JSON.stringify({ roomId: room.id })}\n\n`);

      const unsubscribe = subscribeRoomUpdates(room.id, () => {
        send(`event: update\ndata: ${JSON.stringify({ ts: Date.now() })}\n\n`);
      });

      const heartbeat = setInterval(() => {
        send(': heartbeat\n\n');
      }, 20_000);

      const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // Stream already closed.
        }
      };

      request.signal.addEventListener('abort', cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  });
}
