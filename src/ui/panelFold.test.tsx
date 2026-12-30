import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { unfoldPanel, usePanelFold } from './panelFold';
import { endSentence } from './sentence';

describe('a panel folded by hand', () => {
  it('opens folded again when the player opens it, and whole when a message does', () => {
    const first = renderHook(() => usePanelFold('test-a'));
    act(() => first.result.current.toggle());
    first.unmount();
    const again = renderHook(() => usePanelFold('test-a'));
    expect(again.result.current.folded).toBe(true);
    again.unmount();
    unfoldPanel('test-a');
    expect(renderHook(() => usePanelFold('test-a')).result.current.folded).toBe(false);
  });

  it('unfolds where it stands when a message sends the player to it, and leaves the others alone', () => {
    const here = renderHook(() => usePanelFold('test-b'));
    const other = renderHook(() => usePanelFold('test-c'));
    act(() => { here.result.current.toggle(); other.result.current.toggle(); });
    act(() => unfoldPanel('test-b'));
    expect(here.result.current.folded).toBe(false);
    expect(other.result.current.folded).toBe(true);
  });
});

it('a sentence gets one full stop, never two', () => {
  expect(endSentence('It has to touch the water.')).toBe('It has to touch the water.');
  expect(endSentence('No room here')).toBe('No room here.');
});
