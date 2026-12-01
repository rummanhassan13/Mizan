/**
 * A tiny in-memory channel from the tawbah sheet back to the jar screen, so
 * the jar can show a mercy line after tawbah without routing params.
 * Nothing here is persisted.
 */

export type HomeEvent = { type: 'tawbah'; logId: string };

type Listener = (e: HomeEvent) => void;

const listeners = new Set<Listener>();
let pending: HomeEvent[] = [];

/** Tells the jar screen something happened elsewhere. Queued until a listener reads it. */
export function emitHomeEvent(e: HomeEvent): void {
  if (listeners.size === 0) {
    pending.push(e);
    return;
  }
  listeners.forEach((l) => l(e));
}

/** Subscribes to home events; queued events are delivered at once. Returns an unsubscribe. */
export function onHomeEvent(listener: Listener): () => void {
  listeners.add(listener);
  if (pending.length > 0) {
    const queued = pending;
    pending = [];
    queued.forEach((e) => listener(e));
  }
  return () => {
    listeners.delete(listener);
  };
}

/** Tests only. */
export function resetHomeEvents(): void {
  listeners.clear();
  pending = [];
}
