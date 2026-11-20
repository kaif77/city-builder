import { EFFECT_THROTTLE_MS, type EffectName } from './effects';
import { AUDIO_CHANNELS, DEFAULT_AUDIO, channelGain, normalizeAudio, type AudioChannel, type AudioVolumes } from './mixer';

/**
 * What the engine needs from a real (or fake) audio backend. Keeping this small is what lets the
 * state machine be tested in jsdom, where no AudioContext exists.
 */
export interface AudioPort {
  setGain(channel: AudioChannel, value: number): void;
  playEffect(name: EffectName): void;
  setAmbience(level: number): void;
  suspend(): void;
  resume(): void;
}

export type AudioState = 'locked' | 'playing';

/**
 * audio.md §20: Locked (before the first gesture) → Playing, and Playing ⇄ Muted. Muting keeps the
 * volumes so unmuting restores them; the browser's autoplay rule is honoured by opening the
 * context only inside a real gesture.
 */
export class AudioEngine {
  private port: AudioPort | null = null;
  private volumes: AudioVolumes = { ...DEFAULT_AUDIO };
  private state: AudioState = 'locked';
  private hidden = false;
  private ambienceLevel = 0;
  private playedAt = new Map<EffectName, number>();

  constructor(private readonly openPort: () => AudioPort | null = () => null) {}

  get locked(): boolean {
    return this.state === 'locked';
  }

  get current(): AudioVolumes {
    return { ...this.volumes };
  }

  /** Called from the first pointer/key gesture; safe to call on every gesture. */
  unlock(): boolean {
    if (this.port) {
      this.port.resume();
      return true;
    }
    let port: AudioPort | null = null;
    try {
      port = this.openPort();
    } catch {
      port = null;
    }
    if (!port) return false;
    this.port = port;
    this.state = 'playing';
    this.apply();
    port.resume();
    return true;
  }

  setVolumes(next: AudioVolumes): void {
    this.volumes = normalizeAudio(next);
    this.apply();
  }

  toggleMute(): AudioVolumes {
    this.setVolumes({ ...this.volumes, muted: !this.volumes.muted });
    return this.current;
  }

  /** Play an effect if audio is unlocked, audible and not throttled. */
  effect(name: EffectName, now = Date.now()): boolean {
    if (!this.port || this.state !== 'playing' || this.hidden) return false;
    const last = this.playedAt.get(name) ?? 0;
    if (now - last < EFFECT_THROTTLE_MS[name]) return false;
    this.playedAt.set(name, now);
    this.port.playEffect(name);
    return true;
  }

  /** The camera's zoom sets how loud the ambience sits (0–1). */
  setAmbience(level: number): void {
    this.ambienceLevel = Math.min(1, Math.max(0, Number.isFinite(level) ? level : 0));
    this.port?.setAmbience(this.volumes.muted ? 0 : this.ambienceLevel);
  }

  /** audio.md §4: a hidden tab fades out and a visible one comes back. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    if (!this.port) return;
    if (hidden) this.port.suspend();
    else this.port.resume();
  }

  private apply(): void {
    if (!this.port) return;
    for (const channel of AUDIO_CHANNELS) this.port.setGain(channel, channelGain(channel, this.volumes));
    this.port.setAmbience(this.volumes.muted ? 0 : this.ambienceLevel);
  }
}
