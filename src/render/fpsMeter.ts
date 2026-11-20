import type { QualityPreset } from './quality';

/**
 * The FPS counter and the auto-drop (graphics-settings.md §2, §4 — approved 2026-11-19).
 *
 * §4: "Preset too high: auto-drop if FPS < 25 for 10 s (with a toast, can disable)." The rule is
 * kept here as plain arithmetic over frame times so it can be tested without a renderer: the
 * screen feeds it one tick per frame and it answers with the preset to fall back to, once.
 */

export const FPS_DROP_BELOW = 25;
export const FPS_DROP_SECONDS = 10;
const FPS_WINDOW_MS = 1000;

/**
 * Counts frames between whole seconds and reports a smoothed-enough FPS. Nothing is drawn here;
 * the HUD reads `fps` and the auto-drop reads the same number.
 *
 * A reading appears after `minWindowMs` (a quarter second), not after a full second: the counter
 * used to sit at 0 for the first second of every city, which read as "no frames at all".
 */
export class FpsMeter {
  private windowStart: number | null = null;
  private frames = 0;
  private current = 0;

  constructor(
    private readonly windowMs = FPS_WINDOW_MS,
    private readonly minWindowMs = 250,
  ) {}

  /** One frame at `now` (ms, monotonic). Returns the latest FPS estimate. */
  tick(now: number): number {
    if (this.windowStart === null) {
      this.windowStart = now;
      return this.current;
    }
    this.frames += 1;
    const elapsed = now - this.windowStart;
    // A tab that was hidden can report a huge gap; restart the window instead of reading "0 fps".
    if (elapsed > this.windowMs * 5) {
      this.windowStart = now;
      this.frames = 0;
      return this.current;
    }
    // A provisional reading as soon as there are enough frames to mean anything.
    if (elapsed >= this.minWindowMs) {
      this.current = Math.round((this.frames * 1000) / elapsed);
    }
    if (elapsed >= this.windowMs) {
      this.frames = 0;
      this.windowStart = now;
    }
    return this.current;
  }

  get fps(): number {
    return this.current;
  }
}

const ORDER: readonly QualityPreset[] = ['low', 'medium', 'high'];

/** One step down the ladder, or null at the bottom (Low cannot drop further). */
export function stepDownPreset(preset: QualityPreset): QualityPreset | null {
  const index = ORDER.indexOf(preset);
  if (index <= 0) return null;
  return ORDER[index - 1] ?? null;
}

/**
 * The §4 auto-drop: a preset falls one step after the frame rate stays under 25 for ten seconds,
 * **once per session**, and never while the player has turned it off.
 */
export class AutoDrop {
  private lowMs = 0;
  private dropped = false;

  /** One frame. Returns the preset to switch to, or null when nothing should change. */
  update(deltaMs: number, fps: number, preset: QualityPreset, enabled: boolean): QualityPreset | null {
    if (!enabled || this.dropped) return null;
    if (!Number.isFinite(deltaMs) || deltaMs <= 0) return null;
    // Only a measured frame rate counts; the first second of a city has no reading yet.
    if (fps <= 0) return null;
    if (fps >= FPS_DROP_BELOW) {
      this.lowMs = 0;
      return null;
    }
    this.lowMs += Math.min(deltaMs, 1000);
    if (this.lowMs < FPS_DROP_SECONDS * 1000) return null;
    const next = stepDownPreset(preset);
    this.dropped = true;
    this.lowMs = 0;
    return next;
  }

  /** True once this session has already dropped a preset. */
  get hasDropped(): boolean {
    return this.dropped;
  }
}
