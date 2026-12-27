import { EventEmitter } from 'node:events';

const globalForEvents = globalThis as typeof globalThis & {
  __hybridGmRoomEvents?: EventEmitter;
};

function getEmitter(): EventEmitter {
  if (!globalForEvents.__hybridGmRoomEvents) {
    const emitter = new EventEmitter();
    emitter.setMaxListeners(100);
    globalForEvents.__hybridGmRoomEvents = emitter;
  }
  return globalForEvents.__hybridGmRoomEvents;
}

export function notifyRoomUpdate(roomId: string): void {
  getEmitter().emit(`room:${roomId}`, { updatedAt: Date.now() });
}

export function subscribeRoomUpdates(
  roomId: string,
  listener: () => void
): () => void {
  const emitter = getEmitter();
  const eventName = `room:${roomId}`;
  emitter.on(eventName, listener);
  return () => {
    emitter.off(eventName, listener);
  };
}
