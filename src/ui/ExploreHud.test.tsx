import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { CAR_COLOURS, emptyInput, type ExploreCommand, type ExploreStatus } from '../engine/explore';
import { DEFAULT_EXPLORE } from '../explorePrefs';
import { createI18n } from '../i18n';
import { CarPicker, ExploreHud } from './ExploreHud';

const i18n = createI18n();
beforeAll(async () => {
  await i18n.init();
});

const status = (over: Partial<ExploreStatus> = {}): ExploreStatus => ({
  mode: 'drive',
  flying: false,
  speedKph: 87,
  camera: 'chase',
  event: null,
  eventCount: 0,
  ...over,
});

function hud(mode: 'walk' | 'drive', over: { status?: ExploreStatus | null; note?: string | null } = {}) {
  const input = { current: emptyInput() };
  const command: { current: ExploreCommand | null } = { current: null };
  const props = {
    mode,
    status: over.status === undefined ? status({ mode }) : over.status,
    prefs: { ...DEFAULT_EXPLORE },
    onPrefs: vi.fn(),
    input,
    command,
    note: over.note ?? null,
    onExit: vi.fn(),
  };
  render(<ExploreHud {...props} />);
  return props;
}

describe('the car picker (drive-mode.md §2, §19)', () => {
  it('shows the six cars with top speed and handling, and ticks the remembered one', () => {
    render(<CarPicker prefs={{ ...DEFAULT_EXPLORE, carId: 'suv' }} onPrefs={vi.fn()} onStart={vi.fn()} onCancel={vi.fn()} />);
    for (const id of ['hatchback', 'sedan', 'suv', 'sports', 'van', 'pickup']) expect(screen.getByTestId(`car-${id}`)).toBeTruthy();
    expect(screen.getByTestId('car-suv').getAttribute('aria-checked')).toBe('true');
    expect(screen.getByTestId('car-sedan').getAttribute('aria-checked')).toBe('false');
    expect(screen.getByTestId('car-sports').textContent).toContain('240');
    expect(screen.getByTestId('car-van').textContent).toContain('130');
    expect(screen.getByTestId('car-sports').textContent).toContain('Twitchy');
  });

  it('choosing a car or a colour reports the new preference; Start and Not now work', () => {
    const onPrefs = vi.fn();
    const onStart = vi.fn();
    const onCancel = vi.fn();
    render(<CarPicker prefs={{ ...DEFAULT_EXPLORE }} onPrefs={onPrefs} onStart={onStart} onCancel={onCancel} />);
    fireEvent.click(screen.getByTestId('car-pickup'));
    expect(onPrefs).toHaveBeenLastCalledWith({ ...DEFAULT_EXPLORE, carId: 'pickup' });
    fireEvent.click(screen.getByTestId('car-colour-2'));
    expect(onPrefs).toHaveBeenLastCalledWith({ ...DEFAULT_EXPLORE, colour: CAR_COLOURS[2] });
    fireEvent.click(screen.getByTestId('car-start'));
    expect(onStart).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('car-cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('Esc closes the picker', () => {
    const onCancel = vi.fn();
    render(<CarPicker prefs={{ ...DEFAULT_EXPLORE }} onPrefs={vi.fn()} onStart={vi.fn()} onCancel={onCancel} />);
    fireEvent.keyDown(screen.getByTestId('car-picker'), { key: 'Escape' });
    expect(onCancel).toHaveBeenCalled();
  });

  it('is a labelled dialog with eight colour choices', () => {
    render(<CarPicker prefs={{ ...DEFAULT_EXPLORE }} onPrefs={vi.fn()} onStart={vi.fn()} onCancel={vi.fn()} />);
    expect(screen.getByRole('dialog').getAttribute('aria-label')).toBe('Choose a car');
    expect(CAR_COLOURS).toHaveLength(8);
    expect(screen.getAllByRole('radio', { name: /^Colour \d$/ })).toHaveLength(8);
  });
});

describe('the walk card (walk-mode.md §5, §14)', () => {
  it('shows the keys, the pause note, the stick and the run button, and no speedometer', () => {
    hud('walk');
    expect(screen.getByText(/WASD or arrows walk/)).toBeTruthy();
    expect(screen.getByText("The city's clock is paused while you explore.")).toBeTruthy();
    expect(screen.getByTestId('explore-stick')).toBeTruthy();
    expect(screen.getByTestId('explore-run')).toBeTruthy();
    expect(screen.queryByTestId('explore-speed')).toBeNull();
  });

  it('Leave exits; the gentle camera and the four looks are saved as preferences', () => {
    const props = hud('walk');
    fireEvent.click(screen.getByTestId('explore-exit'));
    expect(props.onExit).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByTestId('explore-comfort'));
    expect(props.onPrefs).toHaveBeenLastCalledWith({ ...DEFAULT_EXPLORE, comfort: true });
    for (const [index, id] of ['sky', 'sun', 'leaf', 'rose'].entries()) {
      fireEvent.click(screen.getByTestId(`explore-look-${id}`));
      expect(props.onPrefs).toHaveBeenLastCalledWith({ ...DEFAULT_EXPLORE, look: index });
    }
  });

  it('the run button holds the run flag while it is pressed', () => {
    const props = hud('walk');
    const run = screen.getByTestId('explore-run');
    run.setPointerCapture = vi.fn();
    fireEvent.pointerDown(run);
    expect(props.input.current.run).toBe(true);
    fireEvent.pointerUp(run);
    expect(props.input.current.run).toBe(false);
  });

  it('shows a note when there is one', () => {
    hud('walk', { note: 'Stuck for a while. Back on the nearest street.' });
    expect(screen.getByTestId('explore-note').textContent).toBe('Stuck for a while. Back on the nearest street.');
  });
});

describe('the drive card (drive-mode.md §5, §6)', () => {
  it('shows the speed, the camera name and the touch pedals', () => {
    hud('drive');
    expect(screen.getByTestId('explore-speed').textContent).toBe('87 km/h');
    expect(screen.getByTestId('explore-camera').textContent).toBe('Chase view');
    for (const id of ['explore-left', 'explore-right', 'explore-gas', 'explore-brake', 'explore-back']) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }
    expect(screen.queryByTestId('explore-stick')).toBeNull();
  });

  it('names the bumper view when it is on, and reads 0 before the first report', () => {
    hud('drive', { status: status({ camera: 'bumper', speedKph: 0 }) });
    expect(screen.getByTestId('explore-camera').textContent).toBe('Bumper view');
    expect(screen.getByTestId('explore-speed').textContent).toBe('0 km/h');
  });

  it('the camera and reset buttons queue a command for the scene', () => {
    const props = hud('drive');
    fireEvent.click(screen.getByTestId('explore-camera'));
    expect(props.command.current).toBe('camera');
    fireEvent.click(screen.getByTestId('explore-reset'));
    expect(props.command.current).toBe('reset');
  });

  it('the pedals set the throttle, the brake and the steering, and let go when released', () => {
    const props = hud('drive');
    const press = (id: string, down: boolean) => {
      const el = screen.getByTestId(id);
      el.setPointerCapture = vi.fn();
      fireEvent[down ? 'pointerDown' : 'pointerUp'](el);
    };
    press('explore-gas', true);
    expect(props.input.current.moveY).toBe(1);
    press('explore-gas', false);
    expect(props.input.current.moveY).toBe(0);
    press('explore-back', true);
    expect(props.input.current.moveY).toBe(-1);
    press('explore-back', false);
    press('explore-brake', true);
    expect(props.input.current.brake).toBe(true);
    press('explore-brake', false);
    press('explore-left', true);
    expect(props.input.current.moveX).toBe(-1);
    press('explore-left', false);
    press('explore-right', true);
    expect(props.input.current.moveX).toBe(1);
    press('explore-right', false);
    expect(props.input.current.moveX).toBe(0);
  });

  it('the steering-help switch is saved as a preference', () => {
    const props = hud('drive');
    fireEvent.click(screen.getByTestId('explore-assist'));
    expect(props.onPrefs).toHaveBeenLastCalledWith({ ...DEFAULT_EXPLORE, assist: true });
  });
});
