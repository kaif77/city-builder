import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import balance from '../data/balance.json';
import { MAPS } from '../engine/mapGen';
import {
  DIFFICULTIES,
  DIFFICULTY_KEYS,
  MODES,
  NAME_MAX,
  START_YEAR_MAX,
  START_YEAR_MIN,
  STYLE_OPTIONS,
  browserStorageHasRoom,
  defaultNameKeys,
  defaultWizardState,
  nextStep,
  previousStep,
  scenarioChoices,
  selectDaily,
  selectScenario,
  setCustomMap,
  setMap,
  setTab,
  sizesOf,
  startMoneyOf,
  toNewCityConfig,
  validateCityName,
  type NewCityConfig,
  type WizardState,
  type WizardTab,
} from '../engine/wizard';
import { DAILY, stagesOf, utcDateOf } from '../engine/scenarios';
import { loadProfile, recentDays } from '../engine/profile';
import type { ModeId } from '../engine/world';
import { mapThumbnail } from './mapThumbnail';
import { listMaps, loadMap, type MapCard } from '../save/mapLibrary';

interface Props {
  initialError?: string | null;
  onCancel: () => void;
  onBuild: (config: NewCityConfig) => void;
}

interface ErrorState {
  key: string;
  vars?: Record<string, string | number>;
}

const MODE_IDS: ModeId[] = ['sandbox', 'classic', 'tough'];
const TABS: Array<{ id: WizardTab; key: string; testId: string }> = [
  { id: 'free', key: 'wizard.tabFree', testId: 'tab-free' },
  { id: 'scenarios', key: 'wizard.tabScenarios', testId: 'tab-scenarios' },
  { id: 'challenges', key: 'wizard.tabChallenges', testId: 'tab-challenges' },
];

function Stars({ value }: { value: number }) {
  return (
    <span className="wizard-stars" aria-hidden="true">
      {'★'.repeat(value)}
      {'☆'.repeat(3 - value)}
    </span>
  );
}

/** Small marks drawn from plain symbols so tags read without words too (maps-new-city aspect 14). */
const TAG_ICONS: Record<string, string> = {
  'map.tag.river': '≈',
  'map.tag.flat': '▭',
  'map.tag.farmland': '⁘',
  'map.tag.hills': '⌒',
  'map.tag.forest': '♣',
  'map.tag.coast': '◠',
  'map.tag.beach': '◡',
  'map.tag.lakes': '◉',
};
const SWIPE_PX = 40;

export function NewCityWizard({ initialError, onCancel, onBuild }: Props) {
  const { t, i18n } = useTranslation();
  const [state, setState] = useState<WizardState>(() => defaultWizardState());
  const [error, setError] = useState<ErrorState | null>(initialError ? { key: initialError } : null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  /** The player's own maps (map-editor.md §7): the Custom section of the map step. */
  const [customs, setCustoms] = useState<MapCard[]>([]);
  const [busy, setBusy] = useState(false);
  const format = (value: number) => new Intl.NumberFormat(i18n.language).format(value);

  useEffect(() => {
    let alive = true;
    (async () => {
      for (const map of MAPS) {
        const url = await mapThumbnail(map.id);
        if (!alive) return;
        setThumbs((current) => ({ ...current, [map.id]: url }));
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    void listMaps().then((cards) => {
      if (alive) setCustoms(cards);
    });
    return () => {
      alive = false;
    };
  }, []);

  const map = MAPS.find((item) => item.id === state.mapId) ?? MAPS[0];
  const mapIndex = MAPS.indexOf(map);
  const [swipeStart, setSwipeStart] = useState<number | null>(null);

  const goNext = useCallback(async () => {
    if (state.step === 3) {
      setBusy(true);
      const room = await browserStorageHasRoom();
      setBusy(false);
      if (!room) {
        setError({ key: 'msg.save.noSpace' });
        return;
      }
      onBuild(toNewCityConfig(state));
      return;
    }
    const result = nextStep(state);
    if (result.errorKey) {
      setError({ key: result.errorKey, vars: result.errorVars });
      return;
    }
    setError(null);
    let next = result.state;
    if (next.step === 2 && !next.cityName.trim()) {
      const { prefixKey, suffixKey } = defaultNameKeys(next.mapId);
      next = { ...next, cityName: `${t(prefixKey)} ${t(suffixKey)}` };
    }
    setState(next);
  }, [onBuild, state, t]);

  const goBack = useCallback(() => {
    setError(null);
    if (state.step === 1) onCancel();
    else setState(previousStep(state));
  }, [onCancel, state]);

  const pickMap = useCallback((id: string) => {
    setError(null);
    setState((current) => setMap(current, id));
  }, []);

  /** A custom map is loaded whole, because its arrays are the city's ground. */
  const pickCustom = useCallback((card: MapCard) => {
    setError(null);
    void loadMap(card.id).then((record) => {
      if (!record) return;
      setState((current) => setCustomMap(current, record.map, record.thumbnail || card.thumbnail));
    });
  }, []);

  const stepMap = useCallback(
    (step: 1 | -1) => pickMap(MAPS[(mapIndex + step + MAPS.length) % MAPS.length].id),
    [mapIndex, pickMap],
  );

  /** A horizontal swipe over the big picture changes the map (left = next). */
  const endSwipe = (clientX: number) => {
    if (swipeStart === null) return;
    const moved = clientX - swipeStart;
    setSwipeStart(null);
    if (Math.abs(moved) < SWIPE_PX) return;
    stepMap(moved > 0 ? -1 : 1);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const typing = (event.target as HTMLElement | null)?.tagName === 'INPUT';
      if (event.key === 'Enter') {
        event.preventDefault();
        void goNext();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        goBack();
      } else if (state.step === 1 && !typing && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
        event.preventDefault();
        stepMap(event.key === 'ArrowRight' ? 1 : -1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [goBack, goNext, stepMap, state.step]);

  const nameCheck = validateCityName(state.cityName);
  const startMoney = startMoneyOf(state);
  const profile = loadProfile();
  const { campaigns, challenges } = scenarioChoices();
  const today = utcDateOf(new Date());
  const dailyPlayed = profile.daily.best[today] ?? null;
  const chosen = state.scenario
    ? [...campaigns, ...challenges].find((item) => item.id === state.scenario?.id) ?? null
    : null;
  const steps = [
    { n: 1, key: 'wizard.stepMap' },
    { n: 2, key: 'wizard.stepCity' },
    { n: 3, key: 'wizard.stepStart' },
  ];
  const styleName = t(STYLE_OPTIONS.find((style) => style.id === state.styleId)?.nameKey ?? 'wizard.style');

  return (
    <div className="wizard-screen" data-testid="wizard" data-step={state.step}>
      <div className="wizard-card">
        <header className="wizard-header">
          <div>
            <h1>{t('wizard.title')}</h1>
            <p className="wizard-subtitle">{t('wizard.subtitle')}</p>
          </div>
          <ol className="wizard-steps" aria-label={t('wizard.step', { current: state.step, total: 3 })}>
            {steps.map((step) => (
              <li
                key={step.n}
                className={step.n === state.step ? 'current' : step.n < state.step ? 'done' : ''}
                aria-current={step.n === state.step ? 'step' : undefined}
              >
                <span className="step-dot">{step.n}</span>
                <span className="step-name">{t(step.key)}</span>
              </li>
            ))}
          </ol>
        </header>

        <nav className="wizard-tabs" role="tablist" aria-label={t('wizard.mode')}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={state.tab === tab.id}
              className={state.tab === tab.id ? 'wizard-tab active' : 'wizard-tab'}
              data-testid={tab.testId}
              onClick={() => setState((current) => setTab(current, tab.id))}
            >
              {t(tab.key)}
            </button>
          ))}
        </nav>

        {state.step === 1 && state.tab !== 'free' ? (
          <section className="wizard-body wizard-scenarios" data-testid="wizard-step-scenario">
            <h2 className="wizard-section-title">
              {t(state.tab === 'scenarios' ? 'wizard.scenariosTitle' : 'wizard.challengesTitle')}
            </h2>
            <p className="wizard-hint">
              {t(state.tab === 'scenarios' ? 'wizard.scenariosHint' : 'wizard.challengesHint')}
            </p>
            <div className="scenario-pick-grid">
              {(state.tab === 'scenarios' ? campaigns : challenges).map((item) => {
                const record = (state.tab === 'scenarios' ? profile.campaigns : profile.challenges)[item.id];
                const active = state.scenario?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={active ? 'scenario-pick selected' : 'scenario-pick'}
                    aria-pressed={active}
                    data-testid={`scenario-${item.id}`}
                    onClick={() => {
                      setError(null);
                      setState((current) => selectScenario(current, item));
                    }}
                  >
                    <span className="scenario-pick-art" aria-hidden="true">
                      {t(item.coverKey ?? item.nameKey).slice(0, 2)}
                    </span>
                    <strong>{t(item.nameKey)}</strong>
                    <span className="scenario-pick-desc">{t(item.descKey)}</span>
                    <span className="scenario-pick-meta">
                      {t('wizard.scenarioMeta', {
                        stages: stagesOf(item).length,
                        money: format(item.startMoney),
                      })}
                    </span>
                    {record ? <Stars value={record.stars} /> : null}
                  </button>
                );
              })}
            </div>

            {state.tab === 'challenges' ? (
              <div className="daily-block">
                <h3>{DAILY.nameKey ? t(DAILY.nameKey) : t('scenario.daily.name')}</h3>
                <p>{t('scenario.daily.desc')}</p>
                <p className="wizard-hint" data-testid="daily-streak">
                  {t('wizard.dailyStreak', { streak: profile.daily.streak })}
                  {dailyPlayed === null ? '' : ` · ${t('wizard.dailyBest', { score: dailyPlayed })}`}
                </p>
                <button
                  type="button"
                  className={state.dailyDate === today ? 'scenario-pick daily selected' : 'scenario-pick daily'}
                  aria-pressed={state.dailyDate === today}
                  data-testid="scenario-daily"
                  onClick={() => {
                    setError(null);
                    setState((current) => selectDaily(current, today));
                  }}
                >
                  <strong>{t('wizard.dailyPlay')}</strong>
                  <span className="scenario-pick-meta">{t('wizard.dailyToday', { date: today })}</span>
                </button>
                <ul className="daily-days" data-testid="daily-days">
                  {recentDays(profile, today).map((day) => (
                    <li key={day.date}>
                      <span>{day.date.slice(5)}</span>
                      <strong>{day.best === null ? '—' : format(day.best)}</strong>
                    </li>
                  ))}
                </ul>
                <p className="wizard-hint">{t('wizard.dailyReplay')}</p>
              </div>
            ) : null}
          </section>
        ) : null}

        {state.step === 1 && state.tab === 'free' ? (
          <section className="wizard-body wizard-maps" data-testid="wizard-step-map">
            {state.customMap ? (
              <div className="map-feature" data-testid="custom-map-feature">
                <div className="map-feature-art">
                  {state.customThumbnail ? (
                    <img src={state.customThumbnail} alt="" draggable={false} />
                  ) : (
                    <div className="thumb-wait" />
                  )}
                </div>
                <div className="map-feature-text">
                  <p className="map-count">{t('wizard.customMapOn')}</p>
                  <h2 data-testid="selected-map-name">{state.customMap.name}</h2>
                  <p>{state.customMap.description || t('wizard.customMapNoDescription')}</p>
                  <div className="chip-row">
                    {state.customMap.tags.map((tag) => (
                      <span className="chip tag" key={tag}>
                        <span className="tag-icon" aria-hidden="true">
                          {TAG_ICONS[tag] ?? '•'}
                        </span>
                        {t(tag)}
                      </span>
                    ))}
                    <span className="chip">
                      {t('wizard.customMapSize', { size: state.customMap.size })}
                    </span>
                  </div>
                  <p className="wizard-hint">{t('wizard.customMapHint')}</p>
                </div>
              </div>
            ) : (
              <div className="map-feature">
                <div className="map-carousel">
                  <button
                    type="button"
                    className="carousel-arrow"
                    aria-label={t('wizard.prevMap')}
                    data-testid="map-prev"
                    onClick={() => stepMap(-1)}
                  >
                    ‹
                  </button>
                  <div
                    className="map-feature-art"
                    key={map.id}
                    data-testid="map-feature-art"
                    onPointerDown={(event) => setSwipeStart(event.clientX)}
                    onPointerUp={(event) => endSwipe(event.clientX)}
                    onPointerCancel={() => setSwipeStart(null)}
                  >
                    {thumbs[map.id] ? (
                      <img src={thumbs[map.id]} alt={t(map.nameKey)} draggable={false} />
                    ) : (
                      <div className="thumb-wait" />
                    )}
                  </div>
                  <button
                    type="button"
                    className="carousel-arrow"
                    aria-label={t('wizard.nextMap')}
                    data-testid="map-next"
                    onClick={() => stepMap(1)}
                  >
                    ›
                  </button>
                </div>
                <div className="map-feature-text">
                  <p className="map-count" data-testid="map-count">
                    {t('wizard.mapCount', { current: mapIndex + 1, total: MAPS.length })}
                  </p>
                  <h2 data-testid="selected-map-name" key={map.id}>
                    {t(map.nameKey)}
                  </h2>
                  <p>{t(map.descKey)}</p>
                  <div className="chip-row">
                    {map.tags.map((tag) => (
                      <span className="chip tag" key={tag}>
                        <span className="tag-icon" aria-hidden="true">
                          {TAG_ICONS[tag] ?? '•'}
                        </span>
                        {t(tag)}
                      </span>
                    ))}
                    {map.startBonus > 0 ? (
                      <span className="chip bonus">{t('wizard.startBonus', { percent: Math.round(map.startBonus * 100) })}</span>
                    ) : null}
                  </div>
                  <p className="wizard-hint">{t('wizard.mapArrowHint')}</p>
                </div>
              </div>
            )}
            <div className="map-grid" role="listbox" aria-label={t('wizard.map')}>
              {MAPS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={item.id === state.mapId}
                  className={item.id === state.mapId ? 'map-card selected' : 'map-card'}
                  data-testid={`map-${item.id}`}
                  onClick={() => pickMap(item.id)}
                >
                  {thumbs[item.id] ? <img src={thumbs[item.id]} alt="" /> : <span className="thumb-wait" />}
                  <span className="map-card-name">{t(item.nameKey)}</span>
                  <span className="map-card-tags">{item.tags.map((tag) => t(tag)).join(' · ')}</span>
                </button>
              ))}
            </div>
            {customs.length > 0 ? (
              <section className="wizard-custom" data-testid="wizard-custom">
                <h3>{t('wizard.customMaps')}</h3>
                <p className="wizard-hint">{t('wizard.customMapsHint')}</p>
                <div className="map-grid" role="listbox" aria-label={t('wizard.customMaps')}>
                  {customs.map((card) => (
                    <button
                      key={card.id}
                      type="button"
                      role="option"
                      aria-selected={card.id === state.mapId}
                      className={card.id === state.mapId ? 'map-card selected' : 'map-card'}
                      data-testid={`custom-map-${card.id}`}
                      onClick={() => pickCustom(card)}
                    >
                      {card.thumbnail ? <img src={card.thumbnail} alt="" /> : <span className="thumb-wait" />}
                      <span className="map-card-name">{card.name}</span>
                      <span className="map-card-tags">
                        {t('wizard.customMapSize', { size: card.size })}
                        {card.tags.length ? ` · ${card.tags.map((tag) => t(tag)).join(' · ')}` : ''}
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            ) : null}
          </section>
        ) : null}

        {state.step === 2 ? (
          <section className="wizard-body wizard-city" data-testid="wizard-step-city">
            <label className="field">
              <span className="field-label">{t('wizard.name')}</span>
              <input
                type="text"
                value={state.cityName}
                maxLength={NAME_MAX + 8}
                data-testid="city-name-input"
                aria-invalid={!nameCheck.ok}
                onChange={(event) => {
                  setError(null);
                  setState({ ...state, cityName: event.target.value });
                }}
                autoFocus
              />
              <span className="field-hint">{t('wizard.nameHint')}</span>
            </label>

            <div className="field">
              <span className="field-label">{t('wizard.size')}</span>
              <div className="chip-row">
                {sizesOf(state).map((size) => (
                  <button
                    key={size}
                    type="button"
                    className={state.size === size ? 'chip active' : 'chip'}
                    aria-pressed={state.size === size}
                    data-testid={`size-${size}`}
                    onClick={() => setState({ ...state, size })}
                  >
                    {t('wizard.sizeOption', { size, km: ((size * balance.terrain.cellMeters) / 1000).toFixed(1) })}
                  </button>
                ))}
              </div>
            </div>

            <div className="field">
              <span className="field-label">{t('wizard.style')}</span>
              <div className="option-grid">
                {STYLE_OPTIONS.map((style) => (
                  <button
                    key={style.id}
                    type="button"
                    className={state.styleId === style.id ? 'option-card selected' : 'option-card'}
                    aria-pressed={state.styleId === style.id}
                    data-testid={`style-${style.id}`}
                    onClick={() => setState({ ...state, styleId: style.id })}
                  >
                    <strong>{t(style.nameKey)}</strong>
                  </button>
                ))}
              </div>
              <span className="field-hint">{t('wizard.styleHint')}</span>
            </div>

            {state.tab === 'free' ? (
            <div className="field">
              <span className="field-label">{t('wizard.mode')}</span>
              <div className="option-grid">
                {MODE_IDS.map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={state.mode === mode ? 'option-card selected' : 'option-card'}
                    aria-pressed={state.mode === mode}
                    data-testid={`mode-${mode}`}
                    onClick={() => setState({ ...state, mode })}
                  >
                    <strong>{t(MODES[mode].labelKey)}</strong>
                    <span>{t(MODES[mode].descKey)}</span>
                  </button>
                ))}
              </div>
            </div>
            ) : null}

            <div className="field-row">
              <div className="field">
                <span className="field-label">{t('wizard.difficulty')}</span>
                <div className="chip-row">
                  {DIFFICULTIES.map((difficulty) => (
                    <button
                      key={difficulty}
                      type="button"
                      className={state.difficulty === difficulty ? 'chip active' : 'chip'}
                      aria-pressed={state.difficulty === difficulty}
                      data-testid={`difficulty-${difficulty}`}
                      onClick={() => setState({ ...state, difficulty })}
                    >
                      {t(DIFFICULTY_KEYS[difficulty])}
                    </button>
                  ))}
                </div>
              </div>
              <label className="field">
                <span className="field-label">{t('wizard.year')}</span>
                <input
                  type="number"
                  min={START_YEAR_MIN}
                  max={START_YEAR_MAX}
                  value={state.startYear}
                  data-testid="start-year"
                  onChange={(event) => setState({ ...state, startYear: Number(event.target.value) })}
                />
              </label>
            </div>
            {state.mode === 'sandbox' ? null : (
              <div className="field">
                <span className="field-label">{t('builders.title')}</span>
                <div className="chip-row">
                  {[true, false].map((on) => (
                    <button
                      key={String(on)}
                      type="button"
                      className={(state.builders !== false) === on ? 'chip active' : 'chip'}
                      aria-pressed={(state.builders !== false) === on}
                      data-testid={`wizard-builders-${on ? 'on' : 'off'}`}
                      onClick={() => setState({ ...state, builders: on })}
                    >
                      {t(on ? 'wizard.buildersOn' : 'wizard.buildersOff')}
                    </button>
                  ))}
                </div>
                <span className="field-hint">{t('wizard.buildersHint')}</span>
              </div>
            )}
          </section>
        ) : null}

        {state.step === 3 ? (
          <section className="wizard-body wizard-summary" data-testid="wizard-step-start">
            <div className="map-feature-art small">
              {thumbs[map.id] ? <img src={thumbs[map.id]} alt={t(map.nameKey)} /> : <div className="thumb-wait" />}
            </div>
            <dl className="summary-list">
              <dt>{t('wizard.summaryName')}</dt>
              <dd data-testid="summary-name">{state.cityName.trim()}</dd>
              <dt>{t('wizard.summaryMap')}</dt>
              <dd>{t(map.nameKey)}</dd>
              <dt>{t('wizard.summarySize')}</dt>
              <dd>{t('wizard.sizeCells', { size: state.size })}</dd>
              <dt>{t('wizard.summaryStyle')}</dt>
              <dd>{styleName}</dd>
              <dt>{t('wizard.summaryMode')}</dt>
              <dd data-testid="summary-mode">
                {chosen
                  ? `${t(chosen.nameKey)} · ${t(DIFFICULTY_KEYS[state.difficulty])}`
                  : state.dailyDate
                    ? `${t('scenario.daily.name')} · ${t(DIFFICULTY_KEYS[state.difficulty])}`
                    : `${t(MODES[state.mode].labelKey)} · ${t(DIFFICULTY_KEYS[state.difficulty])}`}
              </dd>
              <dt>{t('wizard.summaryYear')}</dt>
              <dd>{state.startYear}</dd>
              <dt>{t('wizard.summaryMoney')}</dt>
              <dd data-testid="summary-money">
                {startMoney === null
                  ? `${balance.game.currencySymbol} ${t('hud.sandboxMoney')}`
                  : `${balance.game.currencySymbol} ${format(startMoney)}`}
              </dd>
            </dl>
          </section>
        ) : null}

        {error ? (
          <p className="wizard-error" role="alert" data-testid="wizard-error">
            {t(error.key, error.vars)}
          </p>
        ) : null}

        <footer className="wizard-footer">
          <button type="button" onClick={goBack} data-testid="wizard-back">
            {state.step === 1 ? t('common.cancel') : t('wizard.back')}
          </button>
          <span className="wizard-step-count">{t('wizard.step', { current: state.step, total: 3 })}</span>
          <button
            type="button"
            className="primary"
            disabled={busy}
            onClick={() => void goNext()}
            data-testid={state.step === 3 ? 'wizard-build' : 'wizard-next'}
          >
            {state.step === 3 ? t('wizard.start') : t('wizard.next')}
          </button>
        </footer>
      </div>
    </div>
  );
}
