import { useRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDialogFocus } from './useDialogFocus';

function Dialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useDialogFocus(ref, onClose);
  const first = 'first';
  const second = 'second';
  return (
    <div role="dialog" ref={ref}>
      <button type="button" data-autofocus>
        {first}
      </button>
      <button type="button">{second}</button>
    </div>
  );
}

describe('the dialog keyboard path (accessibility.md §2)', () => {
  it('moves focus into the dialog and back out again', () => {
    const trigger = document.createElement('button');
    document.body.append(trigger);
    trigger.focus();
    const { unmount } = render(<Dialog onClose={vi.fn()} />);
    expect(document.activeElement).toBe(screen.getByText('first'));
    unmount();
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });

  it('keeps Tab and Shift+Tab inside the dialog', () => {
    render(<Dialog onClose={vi.fn()} />);
    const first = screen.getByText('first');
    const second = screen.getByText('second');
    second.focus();
    fireEvent.keyDown(document.activeElement as Element, { key: 'Tab' });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(document.activeElement as Element, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(second);
  });

  it('closes on Esc instead of letting it reach the game shortcuts', () => {
    const onClose = vi.fn();
    const onWindow = vi.fn();
    window.addEventListener('keydown', onWindow);
    render(<Dialog onClose={onClose} />);
    fireEvent.keyDown(document.activeElement as Element, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledOnce();
    expect(onWindow).not.toHaveBeenCalled();
    window.removeEventListener('keydown', onWindow);
  });
});
