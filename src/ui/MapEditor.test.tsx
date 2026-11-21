import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createI18n } from '../i18n';
import { MAP_EDITOR, MAP_START_MONEY, createBlankMap, toggleEdge } from '../engine/mapEditor';
import { resetMemoryAlbum } from '../save/album';
import { discardDraft, loadDraft, resetMemoryMaps } from '../save/mapLibrary';
import { MapEditor } from './MapEditor';

/**
 * The map editor screen (map-editor.md §5, §17 UI rows): the checklist turns as the map changes, the
 * Ground palette names each ground's resource, Details stops the name at 48, the toolbar is
 * Tab-reachable. The 3D ground is not drawn in this environment; the screen's logic is what is tested.
 */

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

beforeEach(() => {
  resetMemoryAlbum();
  resetMemoryMaps();
});

function completeMap() {
  const map = createBlankMap({ name: 'Green Hills', now: '2026-11-19T00:00:00.000Z' });
  return toggleEdge(map, 'n', 6, 'road');
}

describe('the map editor screen (P-14B.3)', () => {
  it('shows the four checklist rows, with the edge still blocking a new map', () => {
    render(<MapEditor onBack={() => undefined} />);
    const edge = screen.getByTestId('checklist-edge');
    expect(edge.getAttribute('data-ok')).toBe('false');
    expect(edge.textContent).toContain('Add at least one road connection at the map edge.');
    expect(screen.getByTestId('checklist-name').getAttribute('data-ok')).toBe('true');
    expect(screen.getByTestId('checklist-start').getAttribute('data-ok')).toBe('true');
    expect(screen.getByTestId('checklist-size').getAttribute('data-ok')).toBe('true');
  });

  it('turns every row green once the map is complete, and says it is ready', () => {
    render(<MapEditor initialMap={completeMap()} onBack={() => undefined} />);
    for (const id of ['name', 'start', 'edge', 'size']) {
      expect(screen.getByTestId(`checklist-${id}`).getAttribute('data-ok')).toBe('true');
    }
    expect(screen.getByText('Ready to save.')).toBeInTheDocument();
  });

  it('shows a blocked row in the checklist when the name is emptied', () => {
    render(<MapEditor initialMap={completeMap()} onBack={() => undefined} />);
    fireEvent.click(screen.getByTestId('editor-details-open'));
    const name = screen.getByTestId('editor-name');
    fireEvent.change(name, { target: { value: '   ' } });
    expect(screen.getByTestId('checklist-name').getAttribute('data-ok')).toBe('false');
    expect(screen.getByTestId('checklist-name').textContent).toContain('Give the map a name.');
  });

  it('names the resource each ground carries, in the palette', () => {
    render(<MapEditor onBack={() => undefined} />);
    const palette = screen.getByTestId('ground-palette');
    const rows = palette.querySelectorAll('button');
    expect(rows).toHaveLength(10);
    expect(screen.getByTestId('ground-farmland').textContent).toContain('carries farmland');
    expect(screen.getByTestId('ground-forest-floor').textContent).toContain('carries forest');
    expect(screen.getByTestId('ground-rock').textContent).toContain('carries ore');
    expect(screen.getByTestId('ground-gravel').textContent).toContain('carries oil');
    expect(screen.getByTestId('ground-grass').textContent).toContain('no resource');
  });

  it('arms a ground from the palette and moves the armed mark with it', () => {
    render(<MapEditor onBack={() => undefined} />);
    fireEvent.click(screen.getByTestId('ground-rock'));
    expect(screen.getByTestId('ground-rock').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('editor-tool-raise').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(screen.getByTestId('editor-tool-raise'));
    expect(screen.getByTestId('editor-tool-raise').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('ground-rock').getAttribute('aria-pressed')).toBe('false');
  });

  it('stops the name at 48 characters and shows the counter', () => {
    render(<MapEditor initialMap={completeMap()} onBack={() => undefined} />);
    fireEvent.click(screen.getByTestId('editor-details-open'));
    const name = screen.getByTestId('editor-name') as HTMLInputElement;
    expect(name.maxLength).toBe(MAP_EDITOR.nameMax);
    fireEvent.change(name, { target: { value: 'x'.repeat(80) } });
    expect(name.value).toHaveLength(MAP_EDITOR.nameMax);
    expect(name.value).toHaveLength(48);
    expect(screen.getByText('48/48')).toBeInTheDocument();
  });

  it('lets the start money be typed freely, clamps it when the field is left, and can be emptied', () => {
    render(<MapEditor initialMap={completeMap()} onBack={() => undefined} />);
    fireEvent.click(screen.getByTestId('editor-details-open'));
    const money = screen.getByTestId('editor-start-money') as HTMLInputElement;
    // Typing 5,000 must not snap: the player is still on the first digits of 50,000.
    fireEvent.change(money, { target: { value: '5000' } });
    expect(money.value).toBe('5000');
    fireEvent.blur(money);
    expect(money.value).toBe(String(MAP_START_MONEY.min));
    expect(money.value).toBe('20000');
    fireEvent.change(money, { target: { value: '500000' } });
    expect(money.value).toBe('500000');
    fireEvent.blur(money);
    expect(money.value).toBe(String(MAP_START_MONEY.max));
    fireEvent.change(money, { target: { value: '' } });
    expect(money.value).toBe('');
    fireEvent.blur(money);
    expect(money.value).toBe('');
    fireEvent.change(money, { target: { value: '80000' } });
    fireEvent.blur(money);
    expect(money.value).toBe('80000');
  });

  it('keeps every toolbar control Tab-reachable and nothing at tabindex -1', () => {
    render(<MapEditor initialMap={completeMap()} onBack={() => undefined} />);
    const toolbar = screen.getByTestId('editor-toolbar');
    const controls = toolbar.querySelectorAll('button, input, select, textarea');
    expect(controls.length).toBeGreaterThan(20);
    for (const control of controls) {
      expect(control.getAttribute('tabindex')).not.toBe('-1');
      // Undo and Redo are the only controls a fresh map has nothing to do with.
      if (['editor-undo', 'editor-redo'].includes(control.getAttribute('data-testid') ?? '')) continue;
      expect((control as HTMLButtonElement).disabled).not.toBe(true);
    }
    const topbar = screen.getByTestId('editor-save');
    expect(topbar.getAttribute('tabindex')).not.toBe('-1');
  });

  it('offers Save, Test play, Export, Import and Details in the top bar', () => {
    render(<MapEditor onBack={() => undefined} />);
    expect(screen.getByTestId('editor-save')).toBeInTheDocument();
    expect(screen.getByTestId('editor-export')).toBeInTheDocument();
    expect(screen.getByTestId('editor-import')).toBeInTheDocument();
    expect(screen.getByTestId('editor-details-open')).toBeInTheDocument();
    expect(screen.getByTestId('editor-test-play').getAttribute('title')).toBe('Test play arrives with the next step.');
  });

  it('closes the leave prompt on Esc instead of asking again', () => {
    render(<MapEditor onBack={() => undefined} />);
    fireEvent.click(screen.getByTestId('editor-details-open'));
    fireEvent.change(screen.getByTestId('editor-name'), { target: { value: 'Changed Hills' } });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('editor-details')).toBeNull();
    // Unsaved work: leaving asks first, and Esc on the prompt cancels it.
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByTestId('editor-leave')).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByTestId('editor-leave')).toBeNull();
    expect(screen.getByTestId('map-editor')).toBeInTheDocument();
  });

  it('refuses to export an incomplete map with the checklist words', () => {
    render(<MapEditor onBack={() => undefined} />);
    fireEvent.click(screen.getByTestId('editor-export'));
    expect(screen.getByTestId('editor-message').textContent).toBe('Add at least one road connection at the map edge.');
  });
});

describe('the editor keeps its safety net honest (2026-11-19 fixes)', () => {
  it('stops saying the map is saved once it is edited again', async () => {
    render(<MapEditor initialMap={completeMap()} onBack={() => undefined} />);
    expect(screen.getByText('Not saved yet')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('editor-save'));
    expect(await screen.findByText('Saved just now')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('editor-details-open'));
    fireEvent.change(screen.getByTestId('editor-name'), { target: { value: 'Renamed Hills' } });
    expect(screen.getByText('Not saved yet')).toBeInTheDocument();
  });

  it('writes a one-minute draft for a new map but never for a saved library map', async () => {
    vi.useFakeTimers();
    try {
      const fresh = render(<MapEditor onBack={() => undefined} />);
      fireEvent.click(screen.getByTestId('editor-details-open'));
      fireEvent.change(screen.getByTestId('editor-name'), { target: { value: 'Drafty Hills' } });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(await loadDraft()).not.toBeNull();
      fresh.unmount();
      await discardDraft();

      render(<MapEditor initialMap={completeMap()} onBack={() => undefined} />);
      fireEvent.click(screen.getByTestId('editor-details-open'));
      fireEvent.change(screen.getByTestId('editor-name'), { target: { value: 'Edited Library Hills' } });
      await vi.advanceTimersByTimeAsync(60_000);
      expect(await loadDraft()).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('Test play (P-14B.4)', () => {
  it('is shut until the checklist is green, then plays the map as it stands', () => {
    const onTestPlay = vi.fn();
    const unfinished = render(<MapEditor onBack={() => undefined} onTestPlay={onTestPlay} />);
    expect(screen.getByTestId('editor-test-play')).toBeDisabled();
    fireEvent.click(screen.getByTestId('editor-test-play'));
    expect(onTestPlay).not.toHaveBeenCalled();
    unfinished.unmount();

    render(<MapEditor initialMap={completeMap()} onBack={() => undefined} onTestPlay={onTestPlay} />);
    expect(screen.getByTestId('editor-test-play')).toBeEnabled();
    fireEvent.click(screen.getByTestId('editor-test-play'));
    expect(onTestPlay).toHaveBeenCalledTimes(1);
    expect(onTestPlay.mock.calls[0][0].name).toBe('Green Hills');
  });
});
