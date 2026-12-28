import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { CARS, CAR_COLOURS, WALK, type ExploreCommand, type ExploreInput, type ExploreStatus } from '../engine/explore';
import type { ExplorePrefs } from '../explorePrefs';
import { useDialogFocus } from './useDialogFocus';

/**
 * The on-screen part of walk and drive mode (`walk-mode.md` §5–§6, `drive-mode.md` §5–§6): a small
 * card with the keys and the way out, the speedometer, and the touch stick and pedals that fill the
 * same input the keyboard does. The rest of the interface is hidden while exploring.
 */

function hex(colour: number): string {
  return `#${colour.toString(16).padStart(6, '0')}`;
}

interface HudProps {
  mode: 'walk' | 'drive';
  status: ExploreStatus | null;
  prefs: ExplorePrefs;
  onPrefs: (prefs: ExplorePrefs) => void;
  input: { current: ExploreInput };
  command: { current: ExploreCommand | null };
  note: string | null;
  onExit: () => void;
}

/** A round touch stick: drag from the centre, the offset becomes −1…1 on both axes. */
function Stick({ input, label }: { input: { current: ExploreInput }; label: string }) {
  const knob = useRef<HTMLSpanElement | null>(null);
  const base = useRef<HTMLDivElement | null>(null);
  const move = (event: React.PointerEvent) => {
    const el = base.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const radius = box.width / 2;
    let dx = (event.clientX - (box.left + radius)) / radius;
    let dy = (event.clientY - (box.top + radius)) / radius;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    input.current.moveX = Math.abs(dx) < 0.12 ? 0 : dx;
    input.current.moveY = Math.abs(dy) < 0.12 ? 0 : -dy;
    if (knob.current) knob.current.style.transform = `translate(${dx * radius * 0.55}px, ${dy * radius * 0.55}px)`;
  };
  const release = (event: React.PointerEvent) => {
    input.current.moveX = 0;
    input.current.moveY = 0;
    if (knob.current) knob.current.style.transform = 'translate(0, 0)';
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };
  return (
    <div
      ref={base}
      className="explore-stick"
      data-testid="explore-stick"
      role="group"
      aria-label={label}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        move(event);
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span ref={knob} className="explore-stick-knob" />
    </div>
  );
}

/** A touch button that holds an input flag while it is pressed. */
function Hold({
  label,
  testId,
  onChange,
  className,
}: {
  label: string;
  testId: string;
  onChange: (down: boolean) => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={className ? `explore-pad ${className}` : 'explore-pad'}
      data-testid={testId}
      aria-label={label}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        onChange(true);
      }}
      onPointerUp={() => onChange(false)}
      onPointerCancel={() => onChange(false)}
    >
      {label}
    </button>
  );
}

export function ExploreHud({ mode, status, prefs, onPrefs, input, command, note, onExit }: HudProps) {
  const { t } = useTranslation();
  return (
    <section className="explore-hud" data-testid="explore-hud" data-mode={mode} aria-label={t(mode === 'walk' ? 'explore.walking' : 'explore.driving')}>
      <div className="explore-card">
        <div className="explore-head">
          <h2>{t(mode === 'walk' ? 'explore.walking' : 'explore.driving')}</h2>
          <button type="button" className="explore-exit" data-testid="explore-exit" onClick={onExit}>
            {t('explore.exit')}
          </button>
        </div>
        <p className="explore-hint">{t(mode === 'walk' ? 'explore.walkHint' : 'explore.driveHint')}</p>
        <p className="explore-hint explore-paused">{t('explore.pausedNote')}</p>
        {mode === 'walk' ? (
          <>
            <label className="settings-toggle">
              <input
                type="checkbox"
                data-testid="explore-comfort"
                checked={prefs.comfort}
                onChange={(event) => onPrefs({ ...prefs, comfort: event.target.checked })}
              />
              {t('explore.comfort')}
            </label>
            <div className="chip-row" role="group" aria-label={t('explore.looksLabel')}>
              {WALK.looks.map((look, index) => (
                <button
                  key={look.id}
                  type="button"
                  className={prefs.look === index ? 'chip active' : 'chip'}
                  aria-pressed={prefs.look === index}
                  data-testid={`explore-look-${look.id}`}
                  onClick={() => onPrefs({ ...prefs, look: index })}
                >
                  <span className="look-dot" style={{ background: hex(look.shirt) }} aria-hidden="true" />
                  {t(`explore.look.${look.id}`)}
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <label className="settings-toggle">
              <input
                type="checkbox"
                data-testid="explore-assist"
                checked={prefs.assist}
                onChange={(event) => onPrefs({ ...prefs, assist: event.target.checked })}
              />
              {t('explore.assist')}
            </label>
            <div className="explore-buttons">
              <button type="button" data-testid="explore-camera" onClick={() => (command.current = 'camera')}>
                {t(status?.camera === 'bumper' ? 'explore.cameraBumper' : 'explore.cameraChase')}
              </button>
              <button type="button" data-testid="explore-reset" onClick={() => (command.current = 'reset')}>
                {t('explore.reset')}
              </button>
            </div>
          </>
        )}
      </div>
      {mode === 'drive' ? (
        <div className="explore-speedo" data-testid="explore-speed" role="status" aria-label={t('explore.speedometer')}>
          {t('explore.speed', { kph: status?.speedKph ?? 0 })}
        </div>
      ) : null}
      {note ? (
        <p className="explore-note" data-testid="explore-note" role="status">
          {note}
        </p>
      ) : null}
      <div className="explore-touch" data-testid="explore-touch">
        {mode === 'walk' ? (
          <>
            <Stick input={input} label={t('explore.stick')} />
            <Hold
              label={t('explore.run')}
              testId="explore-run"
              className="explore-run"
              onChange={(down) => {
                input.current.run = down;
              }}
            />
          </>
        ) : (
          <>
            <div className="explore-steer">
              <Hold
                label={t('explore.steerLeft')}
                testId="explore-left"
                onChange={(down) => {
                  input.current.moveX = down ? -1 : 0;
                }}
              />
              <Hold
                label={t('explore.steerRight')}
                testId="explore-right"
                onChange={(down) => {
                  input.current.moveX = down ? 1 : 0;
                }}
              />
            </div>
            <div className="explore-pedals">
              <Hold
                label={t('explore.gas')}
                testId="explore-gas"
                onChange={(down) => {
                  input.current.moveY = down ? 1 : 0;
                }}
              />
              <Hold
                label={t('explore.brake')}
                testId="explore-brake"
                onChange={(down) => {
                  input.current.brake = down;
                }}
              />
              <Hold
                label={t('explore.reverse')}
                testId="explore-back"
                onChange={(down) => {
                  input.current.moveY = down ? -1 : 0;
                }}
              />
            </div>
          </>
        )}
      </div>
    </section>
  );
}

interface PickerProps {
  prefs: ExplorePrefs;
  onPrefs: (prefs: ExplorePrefs) => void;
  onStart: () => void;
  onCancel: () => void;
}

/** The car picker (drive-mode.md §2): six cars, eight colours, and the last choice already ticked. */
export function CarPicker({ prefs, onPrefs, onStart, onCancel }: PickerProps) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref, onCancel);
  return (
    <div className="car-picker-wrap">
      <div ref={ref} className="car-picker" data-testid="car-picker" role="dialog" aria-modal="true" aria-label={t('drive.pickerTitle')}>
        <h2>{t('drive.pickerTitle')}</h2>
        <p className="settings-hint">{t('drive.pickerHint')}</p>
        <div className="car-grid" role="radiogroup" aria-label={t('drive.pickerTitle')}>
          {CARS.map((car) => (
            <button
              key={car.id}
              type="button"
              role="radio"
              aria-checked={prefs.carId === car.id}
              className={prefs.carId === car.id ? 'car-card active' : 'car-card'}
              data-testid={`car-${car.id}`}
              onClick={() => onPrefs({ ...prefs, carId: car.id })}
            >
              <span className="car-swatch" style={{ background: hex(prefs.colour) }} aria-hidden="true" />
              <strong>{t(car.labelKey)}</strong>
              <span>{t('drive.topSpeed', { kph: car.topKph })}</span>
              <span>{t(car.handlingKey)}</span>
            </button>
          ))}
        </div>
        <h3>{t('drive.colour')}</h3>
        <div className="chip-row" role="radiogroup" aria-label={t('drive.colour')}>
          {CAR_COLOURS.map((colour, index) => (
            <button
              key={colour}
              type="button"
              role="radio"
              aria-checked={prefs.colour === colour}
              aria-label={t('drive.colourOption', { n: index + 1 })}
              className={prefs.colour === colour ? 'colour-dot active' : 'colour-dot'}
              data-testid={`car-colour-${index}`}
              style={{ background: hex(colour) }}
              onClick={() => onPrefs({ ...prefs, colour })}
            />
          ))}
        </div>
        <div className="car-actions">
          <button type="button" className="primary" data-testid="car-start" onClick={onStart}>
            {t('drive.start')}
          </button>
          <button type="button" data-testid="car-cancel" onClick={onCancel}>
            {t('drive.cancel')}
          </button>
        </div>
      </div>
    </div>
  );
}
