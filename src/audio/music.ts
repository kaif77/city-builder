/**
 * The game's music: calm, original loops written here as note data and played by the Web Audio API
 * (audio.md §2, §16). No sample files and no licences: the notes below are the composition.
 *
 * Each loop is eight slow bars. The default is the calm A-minor loop the first build shipped; the
 * other two are the same idea at different hours — a brighter morning and a lower evening. A bigger
 * city gets a fuller mix (the same notes, a little louder); a night hour gets a quieter one
 * (audio.md §2: "tracks rotating, intensity by city size/time of day").
 */

export type MusicTrackId = 'morning' | 'calm' | 'evening';

export const MUSIC_TRACKS: readonly MusicTrackId[] = ['morning', 'calm', 'evening'];

export const MUSIC_BPM = 66;
export const MUSIC_BEATS_PER_BAR = 4;
export const MUSIC_BARS = 8;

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
  /** Seconds; the next loop starts here. */
  length: number;
  notes: MusicNote[];
}

interface TrackDef {
  bpm: number;
  chords: readonly (readonly number[])[];
  /** [bar, beat, semitones from A4, beats long] */
  melody: readonly (readonly [number, number, number, number])[];
  padGain: number;
  bassGain: number;
  melodyGain: number;
}

/** i–VI–III–VII in A minor, one chord a bar, twice: calm, nothing that rushes to resolve. */
const CALM_CHORDS: readonly (readonly number[])[] = [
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
const CALM_MELODY: readonly (readonly [number, number, number, number])[] = [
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

/** Morning: C major, one step above the calm loop, a slightly quicker walk and more melody. */
const MORNING_CHORDS: readonly (readonly number[])[] = [
  [3, 7, 10], // C
  [-2, 2, 5], // G
  [0, 3, 7], // Am
  [-4, 0, 3], // F
  [3, 7, 10],
  [-2, 2, 5],
  [0, 3, 7],
  [-4, 0, 3],
];

const MORNING_MELODY: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 10, 1.5],
  [0, 2, 12, 1],
  [0, 3.5, 10, 0.5],
  [1, 0, 7, 2],
  [1, 2.5, 5, 1],
  [2, 0, 3, 1.5],
  [2, 2, 5, 1],
  [2, 3.5, 7, 0.5],
  [3, 0, 10, 2],
  [3, 3, 7, 1],
  [4, 0, 10, 1.5],
  [4, 2, 12, 1],
  [5, 0.5, 7, 2],
  [5, 3, 5, 1],
  [6, 0, 3, 2.5],
  [7, 0.5, 5, 1.5],
  [7, 2.5, 7, 1.5],
];

/** Evening: G major root, lower voicing and a narrower melody, the same slow pulse. */
const EVENING_CHORDS: readonly (readonly number[])[] = [
  [-2, 2, 5], // G
  [0, 3, 7], // Am
  [-4, 0, 3], // F
  [3, 7, 10], // C
  [-2, 2, 5],
  [0, 3, 7],
  [-4, 0, 3],
  [3, 7, 10],
];

const EVENING_MELODY: readonly (readonly [number, number, number, number])[] = [
  [0, 0, 5, 2],
  [0, 3, 2, 1],
  [1, 0.5, 3, 1.5],
  [1, 2.5, 0, 1.5],
  [2, 0, 5, 2],
  [2, 3, 3, 1],
  [3, 0.5, 0, 2],
  [3, 3, 3, 1],
  [4, 0, 5, 2],
  [4, 2.5, 7, 1],
  [5, 0, 3, 2],
  [5, 3, 0, 1],
  [6, 0.5, 5, 2],
  [7, 0, 2, 1.5],
  [7, 2.5, 0, 1.5],
];

const TRACKS: Record<MusicTrackId, TrackDef> = {
  morning: {
    bpm: 72,
    chords: MORNING_CHORDS,
    melody: MORNING_MELODY,
    padGain: 0.028,
    bassGain: 0.04,
    melodyGain: 0.05,
  },
  calm: {
    bpm: MUSIC_BPM,
    chords: CALM_CHORDS,
    melody: CALM_MELODY,
    padGain: 0.03,
    bassGain: 0.045,
    melodyGain: 0.05,
  },
  evening: {
    bpm: 60,
    chords: EVENING_CHORDS,
    melody: EVENING_MELODY,
    padGain: 0.028,
    bassGain: 0.042,
    melodyGain: 0.045,
  },
};

/** The whole loop as flat note data, rebuilt each call so callers cannot change the source. */
export function musicLoop(track: MusicTrackId = 'calm'): MusicLoop {
  const def = TRACKS[track] ?? TRACKS.calm;
  const beatSeconds = 60 / def.bpm;
  const barSeconds = MUSIC_BEATS_PER_BAR * beatSeconds;
  const bars = def.chords.length;
  const notes: MusicNote[] = [];

  def.chords.forEach((chord, bar) => {
    const at = bar * barSeconds;
    // Pad: the chord held for almost the whole bar, so bars breathe into each other.
    for (const semitones of chord) {
      notes.push({
        voice: 'pad',
        at,
        length: barSeconds - 0.15,
        hz: hz(semitones - 12),
        gain: def.padGain,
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
      gain: def.bassGain,
      attack: 0.25,
      type: 'sine',
    });
  });

  for (const [bar, beat, semitones, beats] of def.melody) {
    notes.push({
      voice: 'melody',
      at: bar * barSeconds + beat * beatSeconds,
      length: Math.min(beats * beatSeconds, barSeconds),
      hz: hz(semitones),
      gain: def.melodyGain,
      attack: 0.06,
      type: 'sine',
    });
  }

  notes.sort((a, b) => a.at - b.at);
  return { length: bars * barSeconds, notes };
}

export interface MusicScene {
  track: MusicTrackId;
  /** 0.6–1: a fuller mix as the city grows, a quieter one at night. */
  intensity: number;
}

const NIGHT_FROM = 5 * 60 + 30;
const NIGHT_UNTIL = 18 * 60 + 30;
/** A city of this many people gets the full mix; a hamlet gets the quietest one. */
export const MUSIC_FULL_CITY = 20_000;

export function isNightMinute(minute: number): boolean {
  if (!Number.isFinite(minute)) return false;
  return minute < NIGHT_FROM || minute >= NIGHT_UNTIL;
}

/**
 * audio.md §2: the track follows the hour and the mix follows the city. Morning until noon, the
 * calm loop through the afternoon, the evening loop from dusk; at night the same track plays at
 * 60 % so it never keeps anyone awake.
 */
export function musicSceneFor(population: number, minute: number): MusicScene {
  const people = Number.isFinite(population) ? Math.max(0, population) : 0;
  const size = 0.75 + 0.25 * Math.min(1, people / MUSIC_FULL_CITY);
  const night = isNightMinute(minute);
  return { track: trackForMinute(minute), intensity: Math.round(size * (night ? 0.6 : 1) * 100) / 100 };
}

export function trackForMinute(minute: number): MusicTrackId {
  const hour = Math.floor((Number.isFinite(minute) ? Math.max(0, minute) : 0) / 60);
  if (hour >= 6 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'calm';
  return 'evening';
}
