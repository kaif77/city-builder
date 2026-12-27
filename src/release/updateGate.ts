/**
 * When the update toast may appear (pwa-release.md §4, §5; owner answer 20).
 *
 * Photo mode and walk/drive own the screen, and a reload in the middle of them would throw the
 * moment away. The screen reports when such a mode is open, and the app hides the toast until it
 * closes. Counted, so two modes at once cannot let a third caller clear the flag.
 */

export const SAVE_NOW_EVENT = 'terra-nova:save-now';

const reasons = new Set<string>();
const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Mark a reason as open (true) or closed (false). Calling it twice with the same value is safe. */
export function setUpdatesBlocked(reason: string, on: boolean): void {
  const had = reasons.has(reason);
  if (on === had) return;
  if (on) reasons.add(reason);
  else reasons.delete(reason);
  notify();
}

export function updatesBlocked(): boolean {
  return reasons.size > 0;
}

export function subscribeUpdateGate(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Test hook: forget every reason (a new city screen starts clean). */
export function resetUpdateGate(): void {
  reasons.clear();
  notify();
}
