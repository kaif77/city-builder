import { describe, expect, it, vi } from 'vitest';
import { AudioEngine, type AudioPort } from './engine';
import { DEFAULT_AUDIO } from './mixer';

function fakePort() {
  const gains: Record<string, number> = {};
  const port: AudioPort = {
    setGain: (channel, value) => {
      gains[channel] = value;
    },
    playEffect: vi.fn(),
    setAmbience: vi.fn(),
    setMusicScene: vi.fn(),
    setAmbienceTone: vi.fn(),
    suspend: vi.fn(),
    resume: vi.fn(),
  };
  return { port, gains, playEffect: port.playEffect as ReturnType<typeof vi.fn> };
}

describe('the audio engine (audio.md §4, §20)', () => {
  it('stays locked and silent until the first gesture', () => {
    const { port } = fakePort();
    const openPort = vi.fn(() => port);
    const engine = new AudioEngine(openPort);
    expect(engine.locked).toBe(true);
    expect(engine.effect('click')).toBe(false);
    expect(openPort).not.toHaveBeenCalled();
    expect(engine.unlock()).toBe(true);
    expect(engine.locked).toBe(false);
    expect(port.resume).toHaveBeenCalled();
  });

  it('a browser without audio keeps the game silent, not broken', () => {
    const engine = new AudioEngine(() => null);
    expect(engine.unlock()).toBe(false);
    expect(engine.locked).toBe(true);
    expect(engine.effect('click')).toBe(false);
    expect(() => engine.setVolumes(DEFAULT_AUDIO)).not.toThrow();
  });

  it('applies the four channel gains on unlock and on every change', () => {
    const { port, gains } = fakePort();
    const engine = new AudioEngine(() => port);
    engine.unlock();
    expect(gains.master).toBe(1);
    expect(gains.music).toBeCloseTo(0.7);
    engine.setVolumes({ ...DEFAULT_AUDIO, music: 0, master: 50 });
    expect(gains.master).toBeCloseTo(0.5);
    expect(gains.music).toBe(0);
  });

  it('mutes every channel and restores the numbers on the next toggle', () => {
    const { port, gains } = fakePort();
    const engine = new AudioEngine(() => port);
    engine.unlock();
    const muted = engine.toggleMute();
    expect(muted.muted).toBe(true);
    expect(muted.music).toBe(70);
    expect(gains.master).toBe(0);
    expect(gains.music).toBe(0);
    const restored = engine.toggleMute();
    expect(restored.muted).toBe(false);
    expect(gains.music).toBeCloseTo(0.7);
  });

  it('throttles an effect so a drag cannot stack sounds', () => {
    const { port, playEffect } = fakePort();
    const engine = new AudioEngine(() => port);
    engine.unlock();
    expect(engine.effect('paint', 1_000)).toBe(true);
    expect(engine.effect('paint', 1_050)).toBe(false);
    expect(engine.effect('paint', 1_100)).toBe(true);
    expect(playEffect).toHaveBeenCalledTimes(2);
    // Different effects do not share a throttle.
    expect(engine.effect('place', 1_100)).toBe(true);
  });

  it('goes quiet in a hidden tab and comes back', () => {
    const { port, playEffect } = fakePort();
    const engine = new AudioEngine(() => port);
    engine.unlock();
    engine.setHidden(true);
    expect(port.suspend).toHaveBeenCalled();
    expect(engine.effect('click', 5_000)).toBe(false);
    engine.setHidden(false);
    expect(port.resume).toHaveBeenCalled();
    expect(playEffect).not.toHaveBeenCalled();
  });

  it('carries the music scene and the night tone, before and after unlock', () => {
    const { port } = fakePort();
    const engine = new AudioEngine(() => port);
    engine.setMusicScene({ track: 'evening', intensity: 0.6 });
    engine.setAmbienceTone(460);
    // Nothing to send yet: the context opens on the first gesture.
    expect(port.setMusicScene).not.toHaveBeenCalled();
    expect(port.setAmbienceTone).not.toHaveBeenCalled();
    engine.unlock();
    expect(port.setMusicScene).toHaveBeenLastCalledWith({ track: 'evening', intensity: 0.6 });
    expect(port.setAmbienceTone).toHaveBeenLastCalledWith(460);
    engine.setMusicScene({ track: 'morning', intensity: 1 });
    expect(port.setMusicScene).toHaveBeenLastCalledWith({ track: 'morning', intensity: 1 });
  });

  it('sends the ambience level, and mute silences it', () => {
    const { port } = fakePort();
    const engine = new AudioEngine(() => port);
    engine.unlock();
    engine.setAmbience(0.5);
    expect(port.setAmbience).toHaveBeenLastCalledWith(0.5);
    engine.toggleMute();
    expect(port.setAmbience).toHaveBeenLastCalledWith(0);
  });
});
