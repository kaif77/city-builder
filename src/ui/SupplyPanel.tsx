import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { BuildingSupplyInfo, Checklist, ChecklistRow, PlantInfo } from '../engine/supplyInfo';
import { supplyNumber, type BuildingSupplyRow } from '../engine/supplyInfo';
import type { HomeMood } from '../engine/homeMood';
import type { SmokeSource } from '../engine/smoke';
import type { RoadGap } from '../engine/roadGaps';
import type { UtilityCategoryId, UtilityRecord } from '../engine/utilities';
import type { Sentence } from '../engine/lotReason';
import { say } from './sentence';

export type SupplyView =
  | { kind: 'checklist' }
  | { kind: 'building'; info: BuildingSupplyInfo; rebuild?: Sentence[]; lack?: UtilityCategoryId }
  | { kind: 'plant'; info: PlantInfo };

interface Props {
  view: SupplyView;
  checklist: Checklist;
  onBuild: (kind: UtilityCategoryId) => void;
  onShow: (kind: UtilityCategoryId) => void;
  /** Fly to the next building that lacks this utility and open its card. */
  onNext: (kind: UtilityCategoryId) => void;
  /** Fly to the break in a road, with the card still open. */
  onShowGap: (gap: RoadGap) => void;
  formatMoney: (value: number) => string;
  /** Sandbox has no money, so the card leaves tax and upkeep out. */
  sandbox: boolean;
  onClose: () => void;
  /** How the people of the home on show feel; left out for anything that is not a lived-in home. */
  mood?: HomeMood | null;
  onShowSmoke?: (source: SmokeSource) => void;
  /** What else to know about this building, such as its fire risk. */
  notes?: Sentence[];
  /** The condition of the plant on show, with repair and replace. */
  plantCare?: ReactNode;
  /** The builders' choices, and who built it. */
  extra?: ReactNode;
  /** Fly to a finished plant that waits for a road, with its card open. */
  onShowPlant?: (plant: UtilityRecord) => void;
  /** What the weather does to the power need, today or tomorrow. */
  weather?: Sentence | null;
}

const MAP_LAYERS: UtilityCategoryId[] = ['power', 'water', 'sewage', 'garbage'];

/**
 * The utilities card (R1 and R3 of the utility review). Three faces of one panel: the checklist
 * that the HUD's "No utility" number opens (power → water → sewage → garbage, with the first
 * problem marked "do this next"), one building's supply, and one plant's output. Every figure is
 * handed in from `src/engine/supplyInfo.ts`; nothing is worked out here.
 */
export function SupplyPanel({ view, checklist, onBuild, onShow, onNext, onShowGap, formatMoney, sandbox, onClose, mood, notes = [], plantCare = null, extra = null, onShowSmoke, onShowPlant, weather }: Props) {
  const { t } = useTranslation();
  /** A row is in trouble when buildings go without or a finished plant stands still. */
  const bad = (row: ChecklistRow) => row.missing > 0 || row.waiting.length > 0;
  const rowClass = (row: ChecklistRow) => (bad(row) ? (row.next ? 'supply-row problem next' : 'supply-row problem') : 'supply-row ok');

  return (
    <section className="tool-panel supply-panel" data-testid="tool-panel" data-panel="supply" data-view={view.kind}>
      <header className="panel-header">
        <h2 data-testid="supply-title">
          {view.kind === 'checklist'
            ? t('supply.title')
            : t(view.kind === 'building' ? view.info.nameKey : view.info.nameKey)}
        </h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>

      {view.kind === 'checklist' ? (
        <>
          <p className="zone-note">{t('supply.hint')}</p>
          {checklist.built === 0 ? (
            <p className="zone-note" data-testid="supply-empty">
              {t('supply.none')}
            </p>
          ) : null}
          <ol className="supply-list" data-testid="supply-list">
            {checklist.rows.map((row, index) => (
              <li
                key={row.kind}
                className={rowClass(row)}
                data-testid={`supply-row-${row.kind}`}
                data-missing={row.missing}
                data-next={row.next}
              >
                <span className="supply-step" aria-hidden="true">
                  {bad(row) ? index + 1 : '✓'}
                </span>
                <span className="supply-main">
                  <strong>{t(`supply.kind.${row.kind}`)}</strong>
                  <span className="supply-why">
                    {row.missing > 0 ? t('supply.missingN', { n: row.missing }) : t('supply.fine')}
                    {row.missing > 0
                      ? ` · ${
                          row.covered
                            ? t('supply.covered')
                            : row.short > 0
                            ? t(`supply.short.${row.kind}`, { n: Math.ceil(row.short) })
                            : row.broken
                              ? t('supply.broken', { n: row.broken.buildings })
                              : t(`supply.why.${row.kind}`)
                        }`
                      : ''}
                  </span>
                  {checklist.built > 0 ? (
                    <span className="supply-why" data-testid={`supply-use-${row.kind}`}>
                      {t(`supply.use.${row.kind}`, { used: Math.ceil(row.demand), made: Math.floor(row.supply) })}
                    </span>
                  ) : null}
                  {row.coming ? (
                    <span className="supply-why" data-testid={`supply-coming-${row.kind}`}>
                      {comingText(row, t)}
                    </span>
                  ) : null}
                  {row.waiting.length > 0 ? (
                    <span className="supply-why bad" data-testid={`supply-idle-${row.kind}`}>
                      {t('supply.idle', { name: t(row.waiting[0].nameKey), n: row.waiting.length })}
                    </span>
                  ) : null}
                  {row.kind === 'power' && weather ? (
                    <span className="supply-why" data-testid="supply-weather">
                      {say(t, weather)}
                    </span>
                  ) : null}
                  {row.next ? <span className="supply-next">{t('supply.next')}</span> : null}
                </span>
                <span className="supply-actions">
                  {row.waiting.length > 0 ? (
                    <button type="button" className={row.next ? 'primary' : undefined} data-testid={`supply-idle-show-${row.kind}`} onClick={() => onShowPlant?.(row.waiting[0])}>
                      {t('supply.idleShow')}
                    </button>
                  ) : null}
                  {row.broken && row.short <= 0 ? (
                    <button type="button" className={row.next ? 'primary' : undefined} data-testid={`supply-gap-${row.kind}`} onClick={() => row.broken && onShowGap(row.broken.gap)}>
                      {t('supply.showGap')}
                    </button>
                  ) : null}
                  <button type="button" className={row.next && row.waiting.length === 0 && (!row.broken || row.short > 0) ? 'primary' : undefined} data-testid={`supply-build-${row.kind}`} onClick={() => onBuild(row.kind)}>
                    {t('supply.build')}
                  </button>
                  {row.missing > 0 ? (
                    <button type="button" data-testid={`supply-next-${row.kind}`} onClick={() => onNext(row.kind)}>
                      {t('supply.showNext')}
                    </button>
                  ) : null}
                  <button type="button" data-testid={`supply-show-${row.kind}`} onClick={() => onShow(row.kind)}>
                    {t('supply.show')}
                  </button>
                </span>
              </li>
            ))}
          </ol>
          {checklist.built > 0 && checklist.allGood ? (
            <p className="zone-note" data-testid="supply-allgood">
              {t('supply.allGood')}
            </p>
          ) : null}
        </>
      ) : null}

      {view.kind === 'building' ? (
        <>
          <dl className="supply-facts" data-testid="supply-facts">
            <div>
              <dt>{t(view.info.typeId === 'homes' ? 'supply.facts.residents' : 'supply.facts.jobs')}</dt>
              <dd data-testid="supply-people">{t('supply.facts.of', { n: view.info.people, max: view.info.capacity })}</dd>
            </div>
            {sandbox ? null : (
              <>
                <div>
                  <dt>{t('supply.facts.tax')}</dt>
                  <dd data-testid="supply-tax">{formatMoney(view.info.tax)}</dd>
                </div>
                <div>
                  <dt>{t('supply.facts.upkeep')}</dt>
                  <dd data-testid="supply-upkeep">{formatMoney(view.info.upkeep)}</dd>
                </div>
              </>
            )}
          </dl>
          {!sandbox && view.info.goodArea > 0 ? (
            <p className="zone-note" data-testid="supply-good-area">
              {t('supply.goodArea', { n: view.info.goodArea })}
            </p>
          ) : null}
          {view.info.state !== 'built' ? (
            <p className="zone-note" data-testid="supply-state">
              {t(`supply.building.${view.info.state}`)}
            </p>
          ) : null}
          {(view.rebuild ?? []).map((line) => (
            <p key={line.key} className="zone-note" data-testid="supply-rebuild">
              {say(t, line)}
            </p>
          ))}
          {view.info.level && !view.rebuild?.length ? (
            <p className="zone-note" data-testid="supply-level" data-level={view.info.level.level}>
              <strong>{t('supply.level.now', { level: view.info.level.level, top: view.info.level.top })}</strong>{' '}
              {t(`supply.level.${view.info.level.next}`, { now: view.info.level.landValue, needed: view.info.level.needed })}{' '}
              <span data-testid="supply-level-holds">
                {t(view.info.level.next === 'top' ? 'supply.level.holdsTop' : 'supply.level.holds', { now: view.info.level.holds, next: view.info.level.nextHolds })}
              </span>
            </p>
          ) : null}
          {view.info.inactive ? (
            <p className="zone-note bad" data-testid="supply-inactive">
              {t('supply.inactive')}
            </p>
          ) : null}
          <ul className="supply-list" data-testid="supply-building">
            {view.info.rows.map((row) => (
              <li key={row.kind} className={row.ok ? 'supply-row ok' : 'supply-row problem'} data-testid={`supply-brow-${row.kind}`} data-ok={row.ok}>
                <span className="supply-step" aria-hidden="true">
                  {row.ok ? '✓' : '!'}
                </span>
                <span className="supply-main">
                  <strong>{t(`supply.kind.${row.kind}`)}</strong>
                  <span className="supply-why">
                    {reasonOf(row, t)}
                  </span>
                </span>
                {!row.ok ? (
                  <span className="supply-actions">
                    {row.gap ? (
                      <button type="button" className="primary" data-testid={`supply-gap-${row.kind}`} onClick={() => row.gap && onShowGap(row.gap)}>
                        {t('supply.showGap')}
                      </button>
                    ) : (
                      <button type="button" data-testid={`supply-fix-${row.kind}`} onClick={() => onBuild(row.kind)}>
                        {t('supply.build')}
                      </button>
                    )}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
          {notes.map((line) => (
            <p key={line.key} className="zone-note" data-testid="building-note">
              {say(t, line)}
            </p>
          ))}
          {mood ? <MoodLines mood={mood} onShowSmoke={onShowSmoke} /> : null}
        </>
      ) : null}

      {view.kind === 'plant' ? (
        <>
          <ul className="supply-list" data-testid="supply-plant">
            <li className="supply-row ok">
              <span className="supply-main">
                <span className="supply-why" data-testid="supply-plant-state">
                  {view.info.site ? say(t, view.info.site) : view.info.daysLeft > 0 ? t('supply.state.ready', { n: Math.ceil(view.info.daysLeft) }) : t(`supply.state.${view.info.state}`)}
                </span>
                <span className="supply-why" data-testid="supply-plant-output">
                  {t(`supply.unit.${view.info.kind}`, { n: view.info.output })}
                </span>
                <span className="supply-why" data-testid="supply-plant-city">
                  {t('supply.cityUse', {
                    kind: t(`supply.kind.${view.info.kind}`),
                    used: Math.round(view.info.cityDemand),
                    made: Math.round(view.info.citySupply),
                  })}
                </span>
                <span className="supply-why" data-testid="supply-plant-reach">
                  {t('supply.reach', { n: view.info.radiusTiles, buildings: view.info.inReach })}
                </span>
              </span>
            </li>
          </ul>
          {plantCare}
        </>
      ) : null}

      {view.kind !== 'checklist' ? extra : null}
      {view.kind !== 'checklist' ? (
        <div className="panel-actions">
          <button type="button" onClick={() => onShow(view.kind === 'plant' ? view.info.kind : firstMissing(view.info))} data-testid="supply-show">
            {t('supply.show')}
          </button>
          {view.kind === 'building' && checklist.rows.some((row) => row.missing > 0) ? (
            <button type="button" className="primary" onClick={() => onNext(view.lack ?? firstMissing(view.info))} data-testid="supply-next">
              {t('supply.showNext')}
            </button>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

/** What is being built and when it runs: "40 more MW are being built. Ready in about 1 day." */
function comingText(row: ChecklistRow, t: (key: string, vars?: Record<string, unknown>) => unknown): string {
  return String(t(`supply.coming.${row.kind}`, { n: supplyNumber(row.coming?.output ?? 0), days: Math.max(1, Math.ceil(row.coming?.days ?? 0)) }));
}

/** How the people here feel, line by line: the same points the Approval card averages (play-test 87). */
function MoodLines({ mood, onShowSmoke }: { mood: HomeMood; onShowSmoke?: (source: SmokeSource) => void }) {
  const { t } = useTranslation();
  const { smoke } = mood;
  // Worst first, so the first line tells.
  const fine = (mood.lines[0]?.points ?? 0) >= 0;
  const signed = (points: number) => `${points > 0 ? '+' : '−'}${Math.abs(points)}`;
  return (
    <div data-testid="home-mood" data-mood={mood.happiness}>
      <p className="panel-title">{t('mood.title', { n: mood.happiness })}</p>
      {fine ? <p className="zone-note">{t('mood.fine')}</p> : null}
      <ul className="mood-lines">
        {mood.lines.map((line) => (
          <li key={line.id} className={line.points < 0 ? 'bad' : undefined} data-testid={`mood-${line.id}`}>
            <span>{t(`approval.line.${line.id}`)}</span>
            <strong>{signed(line.points)}</strong>
          </li>
        ))}
      </ul>
      {smoke ? (
        <p className="zone-note" data-testid="mood-smoke">
          {smoke.kind === 'factories' ? t('mood.smokeFactories', { n: smoke.count }) : t('mood.smokeFrom', { name: t(smoke.nameKey) })}{' '}
          {onShowSmoke ? (
            <button type="button" data-testid="mood-smoke-show" onClick={() => onShowSmoke(smoke)}>
              {t('mood.show')}
            </button>
          ) : null}
        </p>
      ) : null}
    </div>
  );
}

/** Why this building goes without, in one plain sentence: the reason the solve gives, not a guess. */
function reasonOf(row: BuildingSupplyRow, t: (key: string, vars?: Record<string, unknown>) => unknown): string {
  if (row.gap) return String(t(`supply.gap.${row.kind}`, { away: row.gapTiles, n: row.gap.tiles.length }));
  if (row.reason === 'reach') return String(t('supply.notReached', { n: row.nearestTiles ?? 0 }));
  if (row.reason === 'full' || row.reason === 'weather') {
    const amount = t(`supply.amount.${row.kind}`, { used: supplyNumber(row.used), made: supplyNumber(row.made) });
    return String(t(`supply.reason.${row.reason}`, { amount }));
  }
  return String(t(row.reason === 'ok' ? 'supply.connected' : row.reason === 'none' ? 'supply.noSource' : `supply.reason.${row.reason}`));
}

function firstMissing(info: BuildingSupplyInfo): UtilityCategoryId {
  return info.rows.find((row) => !row.ok)?.kind ?? MAP_LAYERS[0];
}
