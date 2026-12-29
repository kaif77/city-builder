import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import type { CityWarning } from '../engine/cityWarnings';
import type { TerrainWorld } from '../engine/world';
import { markOf, pinCountText, type SupplyPin } from '../render/supplyPins';
import { TAKEN } from '../ui/MessageStack';
import type { Box } from '../ui/messageTiming';
import type { SignLayer, SignState } from './layer';
import { edgeOf, signWords, type SignFix } from './words';

interface Props {
  layer: SignLayer;
  world: TerrainWorld;
  warnings: readonly CityWarning[];
  state: SignState;
  onFix: (fix: SignFix) => void;
  onFly: (pin: SupplyPin) => void;
}

const STEP_MS = 100;
const WHITE_ON_RED = ['fire', 'broken', 'break'];

const boxesOf = (selector: string): Box[] =>
  [...document.querySelectorAll<HTMLElement>(selector)].map((item) => item.getBoundingClientRect()).filter((box) => box.width > 0 && box.height > 0);

/** The part of the screen that is free of the bars at the top and the bottom. */
function freeArea(): Box {
  const edge = (selector: string) => document.querySelector(selector)?.getBoundingClientRect();
  const tools = edge('.bottom-bar');
  return {
    left: 8,
    right: window.innerWidth - 8,
    top: Math.max(edge('.city-ticker')?.bottom ?? 0, edge('.topbar')?.bottom ?? 0) + 8,
    bottom: (tools && tools.height > 0 ? tools.top : window.innerHeight) - 8,
  };
}

/** The words over the signs, the green good news and the arrows to what is out of sight (building-signs.md §5). */
export function SignBubbles({ layer, world, warnings, state, onFix, onFly }: Props) {
  const { t } = useTranslation();
  useSyncExternalStore(layer.subscribe, layer.snapshot);
  const live = useRef(state);
  live.current = state;
  const back = useRef<HTMLElement | null>(null);
  const [said, setSaid] = useState('');

  useEffect(() => {
    const timer = window.setInterval(
      () => layer.step(STEP_MS, { ...live.current, running: live.current.running && !document.hidden }, freeArea(), boxesOf(`${TAKEN}, .message-stack:not(.no-room) > :not(.waits)`)),
      STEP_MS,
    );
    const move = (event: PointerEvent) => layer.noteMouse(event.pointerType === 'touch' ? null : { x: event.clientX, y: event.clientY });
    // One Esc closes the words; the next one does what it always does. An open panel or dialog comes first.
    const key = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || layer.turns.open.length === 0 || document.querySelector('[role="dialog"], .tool-panel')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      layer.close();
      back.current?.focus();
      back.current = null;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('keydown', key, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('keydown', key, true);
    };
  }, [layer]);

  const { open } = layer.turns;
  // A tool in hand hides the words at once, not at the next look, so the first click always reaches the map.
  const views = (state.tool ? [] : open).map((item) => ({ item, words: signWords(t, world, item.pin, warnings) }));

  // A new serious problem is read out once.
  const loud = views.find(({ item }) => item.by === 'self' && edgeOf(item.pin) === 'now');
  const loudKey = loud?.item.key;
  const loudText = loud?.words.text ?? '';
  useEffect(() => {
    if (loudKey) setSaid(loudText);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a number that changes in the text is not news
  }, [loudKey]);

  // A Show button puts the keyboard in the words it opened, and Esc gives it back.
  const shown = open.find((item) => item.by === 'show')?.key;
  useEffect(() => {
    if (!shown) return;
    back.current = document.activeElement as HTMLElement | null;
    layer.boxes.get(shown)?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true });
  }, [layer, shown]);

  // New words are measured before anyone sees them.
  useEffect(() => layer.place());

  const box = (key: string) => (element: HTMLElement | null) => {
    if (element) layer.boxes.set(key, element);
    else layer.boxes.delete(key);
  };

  return (
    <div className="sign-layer" data-testid="sign-layer">
      <p className="sr-only" role="status" data-testid="sign-said">{said}</p>
      {views.map(({ item, words }) => (
        <div
          key={item.key}
          ref={box(item.key)}
          className={`sign-place ${item.by === 'self' ? '' : 'asked'}`}
          onPointerEnter={(event) => event.pointerType !== 'touch' && layer.hold(item.key)}
          onPointerLeave={() => layer.hold(null)}
          onFocus={(event) => event.target.matches(':focus-visible') && layer.hold(item.key)}
          onBlur={() => layer.hold(null)}
        >
          <div className={`sign-bubble ${edgeOf(item.pin)}`} data-testid="sign-bubble" data-sign={item.key.split(':')[0]} data-by={item.by} data-count={item.pin.count}>
            <p>
              {words.text}
              {words.more ? <span className="sign-more"> {words.more}</span> : null}
            </p>
            <div className="sign-actions">
              {words.fix ? (
                <button type="button" className="primary" data-testid="sign-fix" onClick={() => { layer.close(item.key); onFix(words.fix); }}>
                  {words.label}
                </button>
              ) : null}
              <button type="button" data-testid="sign-close" aria-label={t('common.close')} onClick={() => layer.close(item.key)}>
                <span className="close-mark" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      ))}
      {layer.good ? (
        <div key={`good-${layer.good.id}`} ref={box('good')} className="sign-place quiet">
          <div className="sign-bubble good" data-testid="sign-good">
            <p>✓ {layer.good.text}</p>
          </div>
        </div>
      ) : null}
      {layer.arrows.map(({ kind, pin }) => {
        const mark = markOf(pin.kind);
        const { text } = signWords(t, world, pin, warnings);
        return (
          <button
            key={kind}
            ref={box(`arrow:${kind}`)}
            type="button"
            className={`sign-place sign-arrow ${WHITE_ON_RED.includes(pin.kind) ? 'filled' : ''}`}
            data-testid="sign-arrow"
            data-sign={kind}
            title={text}
            aria-label={t('sign.arrow', { text })}
            onClick={() => onFly(pin)}
          >
            <span className="sign-tip" aria-hidden="true" ref={(element) => { if (element) layer.tips.set(kind, element); else layer.tips.delete(kind); }} />
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d={mark.path} fill={WHITE_ON_RED.includes(pin.kind) ? '#fff' : mark.color} /></svg>
            {pin.count > 1 ? <span className="sign-count">{pinCountText(pin.count)}</span> : null}
          </button>
        );
      })}
    </div>
  );
}
