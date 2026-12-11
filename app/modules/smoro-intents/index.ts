// JS side of Siri / Shortcuts / Action Button clock on and off. Null on web and in tests.
import { requireOptionalNativeModule } from 'expo';

export type QueuedClock = { action: 'on' | 'off' | 'breakStart' | 'breakEnd'; at: number };

type Native = {
  drain(): QueuedClock[];
  addListener(event: 'onQueued', fn: () => void): { remove(): void };
};

const native = requireOptionalNativeModule<Native>('SmoroIntents');

/** Clock actions Siri or a shortcut saved since last time, oldest first. Empties the queue. */
export function drainClockQueue(): QueuedClock[] {
  if (!native) return [];
  try {
    return native.drain().filter((q) => ['on', 'off', 'breakStart', 'breakEnd'].includes(q.action) && typeof q.at === 'number');
  } catch {
    return [];
  }
}

/** Called when Siri or a shortcut clocks on or off while the app is running. */
export function onClockQueued(fn: () => void): () => void {
  if (!native) return () => {};
  const sub = native.addListener('onQueued', fn);
  return () => sub.remove();
}
