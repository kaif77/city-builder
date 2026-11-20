import { AudioEngine } from './engine';
import { createWebAudioPort } from './webAudio';

/** One engine for the whole app (audio.md §10: volumes live in preferences, the graph does not). */
export const audio = new AudioEngine(createWebAudioPort);

export { AudioEngine } from './engine';
export type { AudioPort } from './engine';
export { EFFECTS, EFFECT_THROTTLE_MS } from './effects';
export type { EffectName } from './effects';
export { DEFAULT_AUDIO, ambienceForZoom, ambienceToneFor, channelGain, clampVolume, normalizeAudio } from './mixer';
export type { AudioChannel, AudioVolumes } from './mixer';
export { MUSIC_TRACKS, isNightMinute, musicSceneFor, trackForMinute } from './music';
export type { MusicScene, MusicTrackId } from './music';
