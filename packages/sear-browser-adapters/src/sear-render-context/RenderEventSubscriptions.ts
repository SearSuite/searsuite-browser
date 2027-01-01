import type { Platform } from '@searsuite/sear-foundation-platform';
import type { EventWithOffset } from '@searsuite/sear-render-context';

type Listener = (event: EventWithOffset) => void;

/** Tracks an individual context's releases by event name and callback, independent of the host. */
export function createRenderEventSubscriptions() {
  const active = new Set<{ type: string; listener: Listener; release: () => void }>();

  function add(platform: Platform, target: unknown, type: string, listener: Listener): () => void {
    const dispose = platform.addEventListener(target, type, (event) => listener(event as EventWithOffset));
    const release = (): void => {
      if (active.delete(subscription)) dispose();
    };
    const subscription = { type, listener, release };
    active.add(subscription);
    return release;
  }

  function remove(type: string, listener: Listener): void {
    for (const subscription of active) {
      if (subscription.type === type && subscription.listener === listener) subscription.release();
    }
  }

  return { add, remove };
}
