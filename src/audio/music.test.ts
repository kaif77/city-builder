import { describe, expect, it } from 'vitest';
import { MUSIC_BARS, MUSIC_BEATS_PER_BAR, MUSIC_BPM, musicLoop } from './music';

describe('the music loop (audio.md §2, §16)', () => {
  const loop = musicLoop();

  it('is eight slow bars long, one loop of about half a minute', () => {
    expect(loop.bpm).toBe(66);
    expect(loop.bars).toBe(MUSIC_BARS);
    const beat = 60 / MUSIC_BPM;
    expect(loop.length).toBeCloseTo(MUSIC_BARS * MUSIC_BEATS_PER_BAR * beat, 5);
    expect(loop.length).toBeGreaterThan(25);
    expect(loop.length).toBeLessThan(35);
  });

  it('every note starts and ends inside the loop, so it repeats without a gap', () => {
    for (const note of loop.notes) {
      expect(note.at).toBeGreaterThanOrEqual(0);
      expect(note.at).toBeLessThan(loop.length);
      expect(note.at + note.length).toBeLessThanOrEqual(loop.length + 0.001);
      expect(note.length).toBeGreaterThan(note.attack);
    }
  });

  it('a pad chord and a bass root on every bar', () => {
    const barSeconds = loop.length / MUSIC_BARS;
    for (let bar = 0; bar < MUSIC_BARS; bar += 1) {
      const at = bar * barSeconds;
      const inBar = loop.notes.filter((note) => note.voice !== 'melody' && Math.abs(note.at - at) < 1e-6);
      expect(inBar.filter((note) => note.voice === 'pad')).toHaveLength(3);
      expect(inBar.filter((note) => note.voice === 'bass')).toHaveLength(1);
    }
  });

  it('the melody is sparse and stays in A minor pentatonic', () => {
    const melody = loop.notes.filter((note) => note.voice === 'melody');
    expect(melody.length).toBeGreaterThanOrEqual(8);
    expect(melody.length).toBeLessThanOrEqual(24);
    const allowed = [0, 3, 5, 7, 10, 12];
    for (const note of melody) {
      const semitones = Math.round(12 * Math.log2(note.hz / 440));
      expect(allowed).toContain(semitones);
    }
  });

  it('sits well under the effects: low gains, real frequencies, sine or triangle only', () => {
    for (const note of loop.notes) {
      expect(note.gain).toBeGreaterThan(0);
      expect(note.gain).toBeLessThan(0.06);
      expect(note.hz).toBeGreaterThan(30);
      expect(note.hz).toBeLessThan(2000);
      expect(['sine', 'triangle']).toContain(note.type);
    }
  });

  it('is data, not state: two reads are identical and separate', () => {
    const again = musicLoop();
    expect(again).toEqual(loop);
    again.notes[0].gain = 0.5;
    expect(musicLoop().notes[0].gain).toBeLessThan(0.06);
  });
});
