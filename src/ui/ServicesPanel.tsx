import { useEffect, useRef, useState } from 'react';
import { usePanelFold } from './panelFold';
import { useTranslation } from 'react-i18next';
import type { Sentence } from '../engine/lotReason';
import { say } from './sentence';
import { isLocked } from '../engine/progression';
import { bindingForAction } from './hotkeys';
import {
  SERVICES,
  SERVICE_CARDS,
  serviceCard,
  serviceDef,
  type SchoolLine,
  type ServiceId,
  type ServiceRecord,
  type ServicesReport,
} from '../engine/services';
import type { ServiceFix, ServiceReason } from '../engine/whoServed';
import { BUILDERS } from '../engine/builders';
import { ServiceReasons } from './ServiceReasons';
import type { ModeId } from '../engine/world';

interface Props {
  serviceId: ServiceId;
  /** What the panel calls itself: `parks` when the Parks button opened it, else `services`. */
  panelId?: string;
  pickedCardId: string | null;
  armed: boolean;
  mode: ModeId;
  residents: number;
  /** Everything the city has unlocked (P-7.4): an unlock is never taken back. */
  unlocked?: string[];
  money: number | null;
  /** Who every building covers right now, from the same solve the inspector will read. */
  report: ServicesReport;
  /** Each kind of school on its own; shown on the Education tab instead of one shared number. */
  schools: SchoolLine[];
  /** What the engine has to say about this service today: who is ill, treated and why. */
  notes?: Sentence[];
  /** Every placed service building, so the switch and its state can be shown per building. */
  records: ServiceRecord[];
  liveLabel: string;
  liveAllowed: boolean | null;
  /** The inspect tool (P-6.3) is armed: a click on a building opens its inspector. */
  inspectArmed: boolean;
  formatMoney: (value: number) => string;
  onService: (id: ServiceId) => void;
  onPickCard: (cardId: string) => void;
  onSwitch: (recordId: string) => void;
  /** Why a building covers nobody, or fewer than it could. Asked only for the rows on show. */
  reasonsOf?: (record: ServiceRecord) => ServiceReason[];
  onFix?: (fix: ServiceFix) => void;
  onInspect: (recordId: string) => void;
  onInspectTool: () => void;
  /** The parks area generator (P-6.9): arm or put away. */
  onFillArea: () => void;
  fillAreaArmed: boolean;
  onClose: () => void;
}

const SERVICE_GLYPH: Record<string, string> = {
  education: '▣',
  health: '✚',
  police: '★',
  fire: '▲',
  deathcare: '⚑',
  parks: '❀',
  builders: '⚒',
};

function PeopleIcon() {
  return (
    <svg className="place-icon" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
      <circle cx="6" cy="3" r="2" />
      <path d="M1.5 11c0-2.6 2-4.2 4.5-4.2S10.5 8.4 10.5 11Z" />
    </svg>
  );
}

/** Why a building covers nobody, in the words the player can act on. */
function stateKey(blocked: string): string {
  return `service.state.${blocked === 'ok' ? 'on' : blocked}`;
}

/**
 * The Services panel (C / K): one tab per service, the cards of the open tab with their price,
 * upkeep, places and reach, and the city's own coverage for that service.
 *
 * Every number is read from the same functions the coverage solve uses, so a card can never
 * promise a reach the game does not apply. The switch is a setting, like a tax slider: it never
 * asks the undo history.
 */
export function ServicesPanel({
  serviceId,
  panelId = 'services',
  pickedCardId,
  armed,
  mode,
  residents,
  unlocked,
  money,
  report,
  schools,
  notes = [],
  records,
  liveLabel,
  liveAllowed,
  inspectArmed,
  formatMoney,
  onService,
  onPickCard,
  onSwitch,
  reasonsOf,
  onFix,
  onInspect,
  onInspectTool,
  onFillArea,
  fillAreaArmed,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [helpOpen, setHelpOpen] = useState(false);
  /** The list of placed buildings stays shut until asked for: open, it hid half of the map (F6). */
  const [listOpen, setListOpen] = useState(false);
  // The list opens below the cards, often under the edge of the panel, so it is brought into view.
  const listRef = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (listOpen) listRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [listOpen]);
  const fold = usePanelFold('services');
  const sandbox = mode === 'sandbox';
  const def = serviceDef(serviceId);
  const cards = SERVICE_CARDS.filter((card) => card.serviceId === serviceId);
  const summary = report.byService[serviceId];
  const rising = records.filter((record) => record.serviceId === serviceId && record.daysLeft > 0).length;
  const placed = records.filter((record) => record.serviceId === serviceId);
  const trouble = placed.filter((record) => ['noRoad', 'noPower', 'noWater'].includes(report.byBuilding[record.id]?.blocked ?? 'ok')).length;

  return (
    <section
      className={
        (fillAreaArmed ? 'tool-panel services-panel filling' : 'tool-panel services-panel') + (fold.folded ? ' folded' : '')
      }
      data-testid="tool-panel"
      data-panel={panelId}
    >
      <header className="panel-header">
        <div className="place-title">
          <h2>{t(def?.nameKey ?? 'bar.services')}</h2>
          <kbd className="place-hotkey">{bindingForAction('tools.services') ?? ''}</kbd>
        </div>
        <div className="brush-row" role="group" aria-label={t('service.tabs')}>
          {SERVICES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className={entry.id === serviceId ? 'chip active' : 'chip'}
              aria-pressed={entry.id === serviceId}
              data-testid={`service-tab-${entry.id}`}
              onClick={() => onService(entry.id)}
            >
              <span aria-hidden="true" style={{ marginRight: '0.25rem' }}>
                {SERVICE_GLYPH[entry.id] ?? '▦'}
              </span>
              {t(entry.nameKey)}
            </button>
          ))}
        </div>
        <div className="place-header-actions">
          <button
            type="button"
            className="place-icon-button"
            data-testid="panel-fold"
            aria-pressed={fold.folded}
            aria-label={fold.folded ? t('panel.unfold') : t('panel.fold')}
            title={fold.folded ? t('panel.unfold') : t('panel.fold')}
            onClick={fold.toggle}
          >
            {fold.folded ? '▴' : '▾'}
          </button>
          <button
            type="button"
            className="place-icon-button"
            data-testid="services-help-toggle"
            aria-expanded={helpOpen}
            aria-controls="services-help"
            aria-label={t('service.help')}
            onClick={() => setHelpOpen((open) => !open)}
          >
            ?
          </button>
          <button
            type="button"
            className="place-icon-button"
            data-testid="panel-close"
            aria-label={t('common.close')}
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </header>

      <div className="place-card-strip">
        <div className={cards.length <= 4 ? 'place-cards centered' : 'place-cards'}>
          {cards.map((card) => {
            const locked = isLocked(unlocked, `card:${card.id}`, card.unlockResidents, residents, sandbox);
            const picked = armed && pickedCardId === card.id;
            const classes = ['place-card'];
            if (picked) classes.push('armed');
            if (locked) classes.push('locked');
            return (
              <button
                key={card.id}
                type="button"
                className={classes.join(' ')}
                aria-pressed={picked}
                data-testid={`service-card-${card.id}`}
                data-price={sandbox ? 0 : card.cost}
                data-locked={locked}
                title={locked ? t('msg.lock.population', { n: card.unlockResidents }) : t(card.nameKey)}
                onClick={() => {
                  onPickCard(card.id);
                  fold.foldIfSmall();
                }}
              >
                <span className="place-thumb">
                  <img src={`${import.meta.env.BASE_URL}thumbs/${card.id}.png`} alt="" loading="lazy" />
                </span>
                <span className="place-name">{t(card.nameKey)}</span>
                <span className="place-price" data-testid={`service-price-${card.id}`}>
                  {sandbox || money === null ? t('place.free') : formatMoney(card.cost)}
                </span>
                <span className="place-detail">
                  <PeopleIcon />
                  {t(card.capacityUnit === 'teams' ? 'builders.cardTeams' : 'service.places', { n: card.capacity })}
                </span>
                <span className="place-detail">
                  {t('service.size', { w: card.w, d: card.d })} {card.reachMeters > 0 ? ` · ${t('service.reach', { n: card.reachMeters })}` : ''}
                </span>
                <span className="place-detail">{t('service.upkeepLine', { cost: formatMoney(card.upkeep) })}</span>
                {locked ? (
                  <span className="zone-lock">{t('msg.lock.population', { n: card.unlockResidents })}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        {cards.length > 4 ? (
          <button
            type="button"
            className="place-scroll"
            data-testid="services-scroll"
            aria-label={t('place.more')}
            onClick={(event) => {
              const strip = event.currentTarget.previousElementSibling as HTMLElement | null;
              strip?.scrollBy({ left: 240, behavior: 'smooth' });
            }}
          >
            ›
          </button>
        ) : null}
      </div>

      {notes.map((line) => (
        <p className="zone-note" key={line.key} data-testid="service-note">
          {say(t, line)}
        </p>
      ))}
      {serviceId === 'education' ? (
        <ul className="service-schools" data-testid="service-schools">
          {schools.map((line) => (
            <li key={line.cardId} data-testid={`service-school-${line.cardId}`}>
              <strong>{t(line.nameKey)}:</strong>{' '}
              {line.library
                ? t(line.built > 0 ? 'service.school.library' : 'service.school.noLibrary', { served: line.served })
                : line.need === 0
                  ? t('service.school.noPupils')
                  : t(line.built > 0 ? 'service.school.some' : 'service.school.none', { served: line.served, need: line.need })}
            </li>
          ))}
        </ul>
      ) : serviceId === 'builders' ? (
        <p className="terrain-live service-summary" data-testid="service-summary">{t('builders.yardNote', { n: BUILDERS.yard.teams, most: BUILDERS.yard.most })}</p>
      ) : summary ? (
        <p className="terrain-live service-summary" data-testid="service-summary" aria-live="polite">
          {summary.buildings === 0
            ? t('service.none')
            : t('service.summary', {
                buildings: summary.buildings,
                operating: summary.operating,
                served: summary.served,
                uncovered: summary.uncovered,
              })}
          {rising > 0 ? ` · ${t('service.rising', { n: rising })}` : null}
        </p>
      ) : null}

      {placed.length > 0 && listOpen ? (
        <ul ref={listRef} className="service-list" data-testid="service-list">
          {placed.map((record) => {
            const card = serviceCard(record.cardId);
            const coverage = report.byBuilding[record.id];
            return (
              <li key={record.id} className="service-row" data-testid={`service-row-${record.id}`}>
                <button
                  type="button"
                  className="service-row-name"
                  data-testid={`service-open-${record.id}`}
                  title={t('service.inspect', { name: card ? t(card.nameKey) : record.cardId })}
                  onClick={() => onInspect(record.id)}
                >
                  {card ? t(card.nameKey) : record.cardId}
                </button>
                <span className="service-row-state" data-testid={`service-state-${record.id}`}>
                  {coverage && coverage.blocked !== 'ok'
                    ? t(stateKey(coverage.blocked))
                    : card?.capacityUnit === 'teams'
                      ? t('service.state.on')
                      : t('service.served', { served: coverage?.served ?? 0, capacity: coverage?.capacity ?? 0 })}
                </span>
                <button
                  type="button"
                  className={record.switchedOff ? 'chip' : 'chip active'}
                  aria-pressed={!record.switchedOff}
                  data-testid={`service-switch-${record.id}`}
                  disabled={record.daysLeft > 0}
                  onClick={() => onSwitch(record.id)}
                >
                  {record.switchedOff ? t('service.switchOn') : t('service.switchOff')}
                </button>
                <ServiceReasons id={record.id} reasons={reasonsOf?.(record) ?? []} onFix={onFix} />
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="service-footer-row">
        {placed.length > 0 ? (
          <button
            type="button"
            className={listOpen ? 'chip active' : 'chip'}
            aria-expanded={listOpen}
            data-testid="service-list-toggle"
            onClick={() => setListOpen((open) => !open)}
          >
            {t(listOpen ? 'service.listHide' : 'service.listShow')}
            {trouble > 0 ? <span className="service-trouble"> · {t('service.listTrouble', { n: trouble })}</span> : null}
          </button>
        ) : null}
        <button
          type="button"
          className={inspectArmed ? 'chip active' : 'chip'}
          aria-pressed={inspectArmed}
          data-testid="service-inspect-tool"
          onClick={onInspectTool}
        >
          {t('service.inspectTool')}
        </button>
        {serviceId === 'parks' ? (
          <button
            type="button"
            className={fillAreaArmed ? 'chip active' : 'chip'}
            aria-pressed={fillAreaArmed}
            data-testid="parks-fill-area"
            title={t('service.fillAreaHint')}
            onClick={onFillArea}
          >
            {t('service.fillArea')}
          </button>
        ) : null}
        <p
          className={liveAllowed === false ? 'terrain-live bad' : liveAllowed ? 'terrain-live ok' : 'terrain-live'}
          data-testid="service-live"
          aria-live="polite"
        >
          {armed ? liveLabel || t('service.howTo') : t('service.pick')}
        </p>
      </div>

      <div id="services-help" className="place-help" data-testid="services-help" hidden={!helpOpen}>
        <strong>{t('service.help')}</strong>
        <p className="zone-note" data-testid="service-note">
          {t('service.note')}
        </p>
      </div>
    </section>
  );
}
