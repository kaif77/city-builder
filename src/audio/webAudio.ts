import { EFFECTS, type EffectName } from './effects';
import type { AudioPort } from './engine';
import type { AudioChannel } from './mixer';
import { musicLoop, type MusicNote } from './music';

type AudioContextCtor = new () => AudioContext;

function contextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/**
 * audio.md §2/§4: the browser's own Web Audio API. master ← music / effects / ambience; the
 * ambience is a soft filtered noise loop whose level the camera zoom sets. No files: every sound
 * is built from oscillators here, so nothing can 404 (audio.md §15).
 */
export function createWebAudioPort(): AudioPort | null {
  const Ctor = contextCtor();
  if (!Ctor) return null;
  let context: AudioContext;
  try {
    context = new Ctor();
  } catch {
    return null;
  }

  const master = context.createGain();
  const music = context.createGain();
  const effects = context.createGain();
  const ambience = context.createGain();
  master.connect(context.destination);
  music.connect(master);
  effects.connect(master);
  ambience.connect(master);

  // A two-second loop of gently filtered noise: city air, not a sea or a wind sound.
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 2), context.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let index = 0; index < data.length; index += 1) {
    last = (last + (Math.random() * 2 - 1) * 0.02) * 0.98;
    data[index] = last;
  }
  const noise = context.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 700;
  filter.Q.value = 0.7;
  const ambienceLevel = context.createGain();
  ambienceLevel.gain.value = 0;
  noise.connect(filter);
  filter.connect(ambienceLevel);
  ambienceLevel.connect(ambience);
  noise.start();

  const gains: Record<AudioChannel, GainNode> = { master, music, effects, ambience };

  // Music: one loop, booked a little ahead so a heavy frame cannot make it stutter. The music
  // channel gain (and mute) still decides how loud, or whether, it is heard.
  const loop = musicLoop();
  let loopStart = context.currentTime + 0.3;
  let nextNote = 0;

  function scheduleNote(note: MusicNote, when: number): void {
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    const hold = Math.max(when + note.attack, when + note.length - 0.4);
    oscillator.type = note.type;
    oscillator.frequency.setValueAtTime(note.hz, when);
    envelope.gain.setValueAtTime(0, when);
    envelope.gain.linearRampToValueAtTime(note.gain, when + note.attack);
    envelope.gain.setValueAtTime(note.gain, hold);
    envelope.gain.exponentialRampToValueAtTime(0.0001, when + note.length);
    oscillator.connect(envelope);
    envelope.connect(music);
    oscillator.start(when);
    oscillator.stop(when + note.length + 0.05);
  }

  function scheduleAhead(): void {
    const horizon = context.currentTime + 2;
    // Bounded so a suspended tab cannot make this loop forever on resume.
    for (let guard = 0; guard < 512; guard += 1) {
      const note = loop.notes[nextNote];
      if (!note || loopStart + note.at >= horizon) return;
      const when = loopStart + note.at;
      if (when > context.currentTime - 0.05) scheduleNote(note, when);
      nextNote += 1;
      if (nextNote >= loop.notes.length) {
        nextNote = 0;
        loopStart += loop.length;
      }
    }
  }

  scheduleAhead();
  if (typeof window !== 'undefined') window.setInterval(scheduleAhead, 400);

  return {
    setGain(channel, value) {
      gains[channel].gain.setTargetAtTime(value, context.currentTime, 0.03);
    },
    playEffect(name: EffectName) {
      const now = context.currentTime;
      for (const tone of EFFECTS[name].tones) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = tone.type;
        oscillator.frequency.setValueAtTime(tone.from, now + tone.at);
        if (tone.to !== undefined) {
          oscillator.frequency.linearRampToValueAtTime(tone.to, now + tone.at + tone.length);
        }
        gain.gain.setValueAtTime(0, now + tone.at);
        gain.gain.linearRampToValueAtTime(tone.gain, now + tone.at + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.at + tone.length);
        oscillator.connect(gain);
        gain.connect(effects);
        oscillator.start(now + tone.at);
        oscillator.stop(now + tone.at + tone.length + 0.02);
      }
    },
    setAmbience(level) {
      // The loop is background: even fully in, it stays under the effects.
      ambienceLevel.gain.setTargetAtTime(level * 0.1, context.currentTime, 0.2);
    },
    suspend() {
      void context.suspend().catch(() => undefined);
    },
    resume() {
      void context.resume().catch(() => undefined);
    },
  };
}
