import { useTranslation } from 'react-i18next';
import { BUILDERS, builtByLine, canChooseSpeed, canSendSecond, fastPrice, jobsOf, siteOf, teamsOn } from '../engine/builders';
import type { BuildSpeed } from '../engine/buildersState';
import type { TerrainWorld } from '../engine/world';
import { say } from './sentence';

interface Props {
  world: TerrainWorld;
  id: string;
  formatMoney: (value: number) => string;
  onSpeed: (speed: BuildSpeed) => void;
  onSecond: (send: boolean) => void;
  onPause: (paused: boolean) => void;
}

const SPEEDS: BuildSpeed[] = ['fast', 'normal', 'careful'];

/** What the player can decide about one site, and who built what stands there (builder-teams.md §22). */
export function BuilderWork({ world, id, formatMoney, onSpeed, onSecond, onPause }: Props) {
  const { t } = useTranslation();
  const project = world.landmarks.find((item) => item.id === id);
  const job = jobsOf(world).find((item) => item.id === id);
  const site = project ?? siteOf(world, id);
  const by = site && !job && !project?.left ? builtByLine(world, site) : null;
  const choose = job && canChooseSpeed(job);
  const extra = choose ? fastPrice(world, job) : 0;
  const second = job && (canSendSecond(world, job) ? 'send' : job.kind !== 'project' && teamsOn(world, id).length > 1 ? 'back' : null);
  const poor = choose && job.speed !== 'fast' && world.treasury !== null && extra > world.treasury;
  if (!by && !choose && !second && !project?.left) return null;
  return (
    <div data-testid="builder-work">
      {by ? <p className="zone-note" data-testid="built-by">{say(t, by)}{site?.speed ? ` ${t(`builders.speed.was.${site.speed}`)}` : ''}</p> : null}
      {choose ? (
        <>
          <p className="panel-title">{t('builders.speed.title')}</p>
          <div className="panel-actions" role="group" aria-label={t('builders.speed.title')}>
            {SPEEDS.map((speed) => (
              <button key={speed} type="button" className={job.speed === speed ? 'chip active' : 'chip'} aria-pressed={job.speed === speed} data-testid={`speed-${speed}`} disabled={speed === 'fast' && poor} onClick={() => onSpeed(speed)}>
                {t(`builders.speed.${speed}`)}
              </button>
            ))}
          </div>
          <p className="zone-note" data-testid="speed-note">
            {poor ? t('builders.speed.poor', { price: formatMoney(extra) }) : t(`builders.speed.note.${job.speed}`, { price: formatMoney(extra), less: Math.round((1 - BUILDERS.speed.fast) * 100), more: Math.round((BUILDERS.speed.careful - 1) * 100) })}
          </p>
        </>
      ) : null}
      {second || project?.left ? (
        <div className="panel-actions">
          {second ? (
            <button type="button" data-testid={`second-${second}`} onClick={() => onSecond(second === 'send')}>
              {t(`builders.second.${second}`, { n: Math.round((1 - BUILDERS.secondTeam) * 100) })}
            </button>
          ) : null}
          {project?.left ? (
            <button type="button" data-testid="project-pause" aria-pressed={project.paused === true} onClick={() => onPause(!project.paused)}>
              {t(project.paused ? 'builders.project.resume' : 'builders.project.pause')}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
