/**
 * Audio volumes (audio.md §2, §19). All numbers are percent, 0–100. The channel gain the mixer
 * uses is master × channel, and mute takes everything to silence without forgetting the numbers.
 */
export const AUDIO_CHANNELS = ['master', 'music', 'effects', 'ambience'] as const;
export type AudioChannel = (typeof AUDIO_CHANNELS)[number];

export interface AudioVolumes {
  master: number;
  music: number;
  effects: number;
  ambience: number;
  muted: boolean;
}

/** audio.md §19, approved 2026-11-19. */
export const DEFAULT_AUDIO: AudioVolumes = { master: 100, music: 70, effects: 100, ambience: 80, muted: false };

export function clampVolume(value: number): number {
  if (!Number.isFinite(value)) return 100;
  return Math.min(100, Math.max(0, Math.round(value)));
}

function volumeOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? clampVolume(value) : fallback;
}

/** Read stored preferences without trusting their shape. */
export function normalizeAudio(value: unknown): AudioVolumes {
  if (!value || typeof value !== 'object') return { ...DEFAULT_AUDIO };
  const raw = value as Partial<AudioVolumes>;
  return {
    master: volumeOr(raw.master, DEFAULT_AUDIO.master),
    music: volumeOr(raw.music, DEFAULT_AUDIO.music),
    effects: volumeOr(raw.effects, DEFAULT_AUDIO.effects),
    ambience: volumeOr(raw.ambience, DEFAULT_AUDIO.ambience),
    muted: raw.muted === true,
  };
}

/** The gain for one channel, 0–1: master × that channel, or 0 while muted. */
export function channelGain(channel: AudioChannel, volumes: AudioVolumes): number {
  if (volumes.muted) return 0;
  const master = clampVolume(volumes.master) / 100;
  if (channel === 'master') return master;
  return master * (clampVolume(volumes[channel]) / 100);
}

/**
 * How loud the ambience sits at this camera distance: close in (zoom 200) is busy, far out
 * (zoom 1100+) is nearly silent. Simple zoom fade, as approved (no positional audio).
 */
export function ambienceForZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return 0;
  return Math.min(1, Math.max(0, 1 - (zoom - 200) / 900));
}

/**
 * day-night.md §6: "ambient sound changes at night". The city-air loop keeps its level and its
 * character, but the filter drops from a bright band to a lower, softer one after dusk, so night
 * sounds like a quieter street rather than the same street turned down.
 */
export function ambienceToneFor(night: boolean): number {
  return night ? 460 : 700;
}
