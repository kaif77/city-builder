import { useEffect, useLayoutEffect, useRef, type MutableRefObject } from 'react';
import { useTranslation } from 'react-i18next';
import type { CityWarning, WarningId } from '../../engine/cityWarnings';
import { LABELS, headAndRest, labelsThatFit, type MapFact } from '../../engine/mapLabels';
import { UTILITY_MARK } from '../../render/utilityIcons';
import { say, showLabel } from '../sentence';
import { Icon } from './Icon';

/** Where a tile stands on the screen now, and whether the camera sees it at all. */
export type ProjectTile = (x: number, z: number, up: number) => { x: number; y: number; seen: boolean; zoom: number };

interface Props {
  problems: readonly CityWarning[];
  facts: readonly MapFact[];
  mostFacts: number;
  projectRef: MutableRefObject<ProjectTile | null>;
  stepOf: (id: WarningId) => number | undefined;
  onFix: (warning: CityWarning) => void;
  onShow: (warning: CityWarning) => void;
  onClose: (warning: CityWarning) => void;
  /** The problems that have a label right now; the others stay in the message column. */
  onPlaced: (ids: ReadonlySet<string>) => void;
}

/** Nothing on the map may cover these. */
const TAKEN = '.hud-card, .tool-panel, .tool-dock, .left-rail, .wheel-button, .wheel-core, .tutorial-card, .city-ticker, .time-menu, .more-menu, .demand-card, .disaster-alert, .confirm-bar, .scenario-card, .sign-place:not(.quiet)';
/** How often the choice of labels is made again. Their places follow the camera on every frame. */
const CHOOSE_MS = 250;
const PROBLEM_UP = 14;

/**
 * Speech bubbles over the places they are about (hud-toolbar.md, Living Map): red for a problem with the
 * button that fixes it, dark for a fact. They are plain page elements that follow the camera.
 */
export function MapLabels({ problems, facts, mostFacts, projectRef, stepOf, onFix, onShow, onClose, onPlaced }: Props) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const placedRef = useRef('');
  const reportRef = useRef(onPlaced);
  reportRef.current = onPlaced;
  const spotted = problems.filter((item) => item.spot !== null);
  const spots = useRef<Array<{ id: string; places: Array<{ x: number; z: number }>; up: number; fact: boolean }>>([]);
  spots.current = [
    ...spotted.map((item) => {
      // A problem that is true in many places stands over one of them the player can see. The Show button's
      // last place comes first, so the label is there when the camera arrives.
      const places = item.spots?.length ? item.spots : [item.spot!];
      const step = Math.max(0, (stepOf(item.id) ?? 0) - 1) % places.length;
      return { id: item.id as string, places: [...places.slice(step), ...places.slice(0, step)].map((spot) => ({ x: spot.x + 0.5, z: spot.z + 0.5 })), up: PROBLEM_UP, fact: false };
    }),
    ...facts.map((fact) => ({ id: fact.id, places: [{ x: fact.x, z: fact.z }], up: fact.up, fact: true })),
  ];
  const mostRef = useRef(mostFacts);
  mostRef.current = mostFacts;

  useLayoutEffect(() => {
    let frame = 0;
    let chosenAt = -Infinity;
    let shown = new Set<string>();
    /** Which of its places each label stands over; kept while it fits, so a label does not hop about. */
    const over = new Map<string, number>();
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const host = ref.current;
      const project = projectRef.current;
      if (!host || !project) return;
      const nodes = new Map([...host.children].map((node) => [(node as HTMLElement).dataset.label ?? '', node as HTMLElement]));
      if (now - chosenAt >= CHOOSE_MS) {
        chosenAt = now;
        const taken = [...document.querySelectorAll<HTMLElement>(TAKEN)].map((item) => item.getBoundingClientRect()).filter((box) => box.width > 0 && box.height > 0);
        const edge = LABELS.edgePixels;
        const area = { left: edge, top: edge, right: window.innerWidth - edge, bottom: window.innerHeight - edge };
        const next = new Set<string>();
        let count = 0;
        // One label at a time, problems first: each takes the first of its places where it fits.
        for (const spot of spots.current) {
          const node = nodes.get(spot.id);
          if (!node || (spot.fact && count >= mostRef.current)) continue;
          const width = node.offsetWidth;
          const height = node.offsetHeight + 8;
          const last = over.get(spot.id) ?? 0;
          const order = [last, ...spot.places.keys()].filter((index) => spot.places.length > index);
          for (const index of order) {
            const at = project(spot.places[index].x, spot.places[index].z, spot.up);
            if (!at.seen || at.zoom > LABELS.farthestZoom) continue;
            if (labelsThatFit([{ id: spot.id, x: at.x, y: at.y, width, height }], area, taken).size === 0) continue;
            over.set(spot.id, index);
            next.add(spot.id);
            taken.push(new DOMRect(at.x - width / 2, at.y - height, width, height));
            if (spot.fact) count += 1;
            break;
          }
        }
        shown = next;
        for (const [id, node] of nodes) node.classList.toggle('shown', shown.has(id));
        const placed = spots.current.filter((spot) => !spot.fact && shown.has(spot.id)).map((spot) => spot.id);
        const key = placed.join();
        if (key !== placedRef.current) {
          placedRef.current = key;
          reportRef.current(new Set(placed));
        }
      }
      for (const spot of spots.current) {
        const node = nodes.get(spot.id);
        if (!node || !shown.has(spot.id)) continue;
        const place = spot.places[over.get(spot.id) ?? 0] ?? spot.places[0];
        const at = project(place.x, place.z, spot.up);
        node.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px) translate(-50%, -100%)`;
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [projectRef]);

  // With the labels gone every problem goes back to the message column.
  useEffect(
    () => () => {
      placedRef.current = '';
      reportRef.current(new Set());
    },
    [],
  );

  return (
    <div className="map-labels" data-testid="map-labels" ref={ref}>
      {spotted.map((warning) => {
        const [first, rest] = headAndRest(say(t, warning));
        return (
        <div key={warning.id} className="map-label bad" data-label={warning.id} data-testid="map-label" role="status">
          <button type="button" className="map-label-close" data-testid="map-label-close" aria-label={t('common.close')} onClick={() => onClose(warning)}>
            <Icon id="close" size={16} />
          </button>
          <b>{first}</b>
          {rest ? <span>{rest}</span> : null}
          <span className="map-label-actions">
            {warning.fix ? (
              <button type="button" data-testid="map-label-fix" onClick={() => onFix(warning)}>
                {t(`warn.fix.${warning.id}`)}
              </button>
            ) : null}
            {(warning.spots?.length ?? 0) > 1 ? (
              <button type="button" className="quiet" data-testid="map-label-show" onClick={() => onShow(warning)}>
                {showLabel(t, warning, stepOf(warning.id))}
              </button>
            ) : null}
          </span>
        </div>
        );
      })}
      {facts.map((fact) => (
        <div key={fact.id} className="map-label fact" data-label={fact.id} data-testid="map-fact" data-kind={fact.kind}>
          <b>
            {fact.kind === 'supply' && fact.supply ? (
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                <path d={UTILITY_MARK[fact.supply].path} fill="currentColor" />
              </svg>
            ) : (
              <Icon id={fact.kind === 'mood' ? 'moodUp' : 'spot'} size={18} />
            )}
            {t(fact.title, fact.vars)}
          </b>
          {fact.line ? <span>{t(fact.line, fact.vars)}</span> : null}
        </div>
      ))}
    </div>
  );
}
