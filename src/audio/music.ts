/**
 * The game's music: one calm, original loop written here as note data and played by the Web Audio
 * API (audio.md §2, §16). No sample files and no licences: the notes below are the composition.
 *
 * Eight bars at a slow 66 bpm in A minor (Am–F–C–G, twice), a sustained pad, a soft bass on each
 * bar's root and a sparse melody that leaves most of the bar empty. The loop is ~29 seconds, so a
 * player hears it come round rarely; it is meant to sit under the city, not over it.
 */

export const MUSIC_BPM = 66;
export const MUSIC_BEATS_PER_BAR = 4;
export const MUSIC_BARS = 8;

const BEAT_SECONDS = 60 / MUSIC_BPM;
const A4 = 440;

/** Semitones away from A4 (0 = 440 Hz, 12 = 880 Hz). */
function hz(semitones: number): number {
  return A4 * 2 ** (semitones / 12);
}

export type MusicVoice = 'pad' | 'bass' | 'melody';

export interface MusicNote {
  voice: MusicVoice;
  /** Seconds after the loop starts. */
  at: number;
  /** Seconds the note lasts, including its release. */
  length: number;
  hz: number;
  /** Peak gain, 0–1, before the music channel volume. */
  gain: number;
  /** Seconds to reach the peak. */
  attack: number;
  type: OscillatorType;
}

export interface MusicLoop {
  bpm: number;
  bars: number;
  /** Seconds; the next loop starts here. */
  length: number;
  notes: MusicNote[];
}

/** i–VI–III–VII in A minor, one chord a bar, twice: calm, nothing that rushes to resolve. */
const CHORDS: readonly (readonly number[])[] = [
  [0, 3, 7], // Am
  [-4, 0, 3], // F
  [3, 7, 10], // C
  [-2, 2, 5], // G
  [0, 3, 7],
  [-4, 0, 3],
  [3, 7, 10],
  [-2, 2, 5],
];

/** Sparse melody: [bar, beat, semitones from A4, beats long]. Pentatonic, so nothing clashes. */
const MELODY: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 7, 2],
  [0, 2.5, 5, 1],
  [1, 0.5, 3, 2],
  [1, 3, 0, 1],
  [2, 0, 7, 2.5],
  [2, 3, 5, 1],
  [3, 0.5, 5, 2],
  [3, 2.5, 5, 1.5],
  [4, 0, 7, 2],
  [4, 2.5, 10, 1],
  [5, 0.5, 3, 2],
  [5, 3, 0, 1],
  [6, 0, 7, 2.5],
  [6, 3, 5, 1],
  [7, 0.5, 5, 2],
  [7, 2.5, 5, 1.5],
];

const PAD_GAIN = 0.03;
const BASS_GAIN = 0.045;
const MELODY_GAIN = 0.05;

/** The whole loop as flat note data, rebuilt each call so callers cannot change the source. */
export function musicLoop(): MusicLoop {
  const barSeconds = MUSIC_BEATS_PER_BAR * BEAT_SECONDS;
  const notes: MusicNote[] = [];

  CHORDS.forEach((chord, bar) => {
    const at = bar * barSeconds;
    // Pad: the chord held for almost the whole bar, so bars breathe into each other.
    for (const semitones of chord) {
      notes.push({
        voice: 'pad',
        at,
        length: barSeconds - 0.15,
        hz: hz(semitones - 12),
        gain: PAD_GAIN,
        attack: 1.1,
        type: 'triangle',
      });
    }
    // Bass: the root two octaves below the pad, soft and short enough to keep the bar moving.
    notes.push({
      voice: 'bass',
      at,
      length: barSeconds * 0.8,
      hz: hz(chord[0] - 24),
      gain: BASS_GAIN,
      attack: 0.25,
      type: 'sine',
    });
  });

  for (const [bar, beat, semitones, beats] of MELODY) {
    notes.push({
      voice: 'melody',
      at: bar * barSeconds + beat * BEAT_SECONDS,
      length: beats * BEAT_SECONDS,
      hz: hz(semitones),
      gain: MELODY_GAIN,
      attack: 0.06,
      type: 'sine',
    });
  }

  notes.sort((a, b) => a.at - b.at);
  return { bpm: MUSIC_BPM, bars: MUSIC_BARS, length: MUSIC_BARS * barSeconds, notes };
}
