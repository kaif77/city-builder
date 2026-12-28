import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetUpdateGate, setUpdatesBlocked, subscribeUpdateGate, updatesBlocked } from './updateGate';

afterEach(() => resetUpdateGate());

describe('the update gate (pwa-release.md §5, owner answer 20)', () => {
  it('starts open', () => {
    expect(updatesBlocked()).toBe(false);
  });

  it('blocks while photo mode is open and opens again when it closes', () => {
    setUpdatesBlocked('photo', true);
    expect(updatesBlocked()).toBe(true);
    setUpdatesBlocked('photo', false);
    expect(updatesBlocked()).toBe(false);
  });

  it('keeps blocking while another reason is still open', () => {
    setUpdatesBlocked('photo', true);
    setUpdatesBlocked('explore', true);
    setUpdatesBlocked('photo', false);
    expect(updatesBlocked()).toBe(true);
    setUpdatesBlocked('explore', false);
    expect(updatesBlocked()).toBe(false);
  });

  it('tells subscribers on a real change only', () => {
    const listener = vi.fn();
    const stop = subscribeUpdateGate(listener);
    setUpdatesBlocked('photo', true);
    setUpdatesBlocked('photo', true);
    expect(listener).toHaveBeenCalledTimes(1);
    setUpdatesBlocked('photo', false);
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
    setUpdatesBlocked('explore', true);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});
