import { startNewWeather } from '../engine/weather';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { mapById } from '../engine/mapGen';
import { buildWorld, type BuildStage } from '../engine/mapBuilder';
import type { NewCityConfig } from '../engine/wizard';
import type { TerrainWorld } from '../engine/world';
import { mapThumbnail } from './mapThumbnail';
import { DAILY, startScenario } from '../engine/scenarios';

interface Props {
  config: NewCityConfig;
  onReady: (world: TerrainWorld) => void;
  onFailed: () => void;
}

const STAGE_KEYS: Record<BuildStage, string> = {
  shaping: 'wizard.loadingShaping',
  water: 'wizard.loadingWater',
  ready: 'wizard.loadingReady',
};
const STAGES: BuildStage[] = ['shaping', 'water', 'ready'];
const TIP_COUNT = 4;
const TIP_MS = 2600;
/** Shortest time each stage line stays, so the player can read it. */
const STAGE_MIN_MS = 350;

export function LoadingScreen({ config, onReady, onFailed }: Props) {
  const { t } = useTranslation();
  const [stage, setStage] = useState<BuildStage>('shaping');
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIP_COUNT));
  const [thumb, setThumb] = useState('');
  const callbacks = useRef({ onReady, onFailed });
  callbacks.current = { onReady, onFailed };

  useEffect(() => {
    let alive = true;
    // A custom map has no generated look to draw: its library card carries its picture.
    if (config.customThumbnail) setThumb(config.customThumbnail);
    else if (!config.customMap) void mapThumbnail(config.mapId).then((url) => alive && setThumb(url));
    const timer = window.setInterval(() => setTip((value) => (value + 1) % TIP_COUNT), TIP_MS);
    const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));
    (async () => {
      try {
        const reached: BuildStage[] = [];
        const world = await buildWorld(config, (next) => reached.push(next));
        // A campaign, challenge or the Daily Challenge starts on the fresh map (Phase 12): its own
        // purse, its runner and its rule. Free play is untouched, so nothing changes for it.
        if (config.scenario) {
          startScenario(world, config.scenario.id, { day: 1, difficulty: config.difficulty });
        } else if (config.dailyDate) {
          startScenario(world, DAILY.id, { day: 1, date: config.dailyDate, difficulty: 'casual' });
        }
        if (config.builders === false) world.builders.on = false;
        // Every city gets its own weather; a scenario's is its own seed's, so the Daily Challenge is the same for everyone.
        startNewWeather(world, world.scenario?.daily?.seed);
        for (const next of STAGES) {
          if (!alive) return;
          if (!reached.includes(next)) continue;
          setStage(next);
          await wait(STAGE_MIN_MS);
        }
        if (alive) callbacks.current.onReady(world);
      } catch (error) {
        console.warn('[terrain] generation failed', error);
        if (alive) callbacks.current.onFailed();
      }
    })();
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, [config]);

  const map = mapById(config.mapId);
  return (
    <div className="loading-screen" data-testid="loading-screen" data-stage={stage}>
      <div className="loading-card">
        <div className="loading-map">{thumb ? <img src={thumb} alt="" /> : <div className="thumb-wait" />}</div>
        <h1>{t('loading.title')}</h1>
        <p className="loading-city">
          {config.cityName} · {map ? t(map.nameKey) : ''}
        </p>
        <ol className="loading-stages">
          {STAGES.map((item) => {
            const index = STAGES.indexOf(item);
            const current = STAGES.indexOf(stage);
            const cls = index < current ? 'done' : index === current ? 'current' : '';
            return (
              <li key={item} className={cls} data-testid={`loading-stage-${item}`}>
                {t(STAGE_KEYS[item])}
              </li>
            );
          })}
        </ol>
        <p className="loading-tip" data-testid="loading-tip">
          {t(`wizard.loadingTip.${tip}`)}
        </p>
      </div>
    </div>
  );
}
