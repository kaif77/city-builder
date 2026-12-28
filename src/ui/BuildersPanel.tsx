import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BUILDERS, buildersOn, daysToStart, jobsOf, privateBuilders, teamCount, teamNameKey, teamsOf, type Job } from '../engine/builders';
import type { TerrainWorld } from '../engine/world';

interface Props {
  world: TerrainWorld;
  onShow: (job: Job) => void;
  onUp: (job: Job) => void;
  onCancel: (job: Job) => void;
  onSwitch: (on: boolean) => void;
  onYard: () => void;
  onClose: () => void;
}

/** The builders: what every team does, what waits for one, and how the city gets more of them (builder-teams.md §5). */
export function BuildersPanel({ world, onShow, onUp, onCancel, onSwitch, onYard, onClose }: Props) {
  const { t } = useTranslation();
  const [idle, setIdle] = useState(false);
  const on = buildersOn(world);
  const jobs = jobsOf(world);
  const byId = new Map(jobs.map((job) => [job.id, job]));
  const teams = teamsOf(world);
  const free = teams.filter((team) => !team.job);
  const queue = world.builders.queue.flatMap((id) => byId.get(id) ?? []);
  const own = privateBuilders(world);
  const yards = world.services.filter((record) => record.cardId === BUILDERS.yard.cardId).length;
  const days = (left: number) => t(left > 1 ? 'builders.days' : 'builders.day', { n: Math.ceil(left) });
  const show = (job: Job) => (
    <button type="button" data-testid={`builders-show-${job.id}`} onClick={() => onShow(job)}>
      {t('common.show')}
    </button>
  );
  return (
    <section className="tool-panel supply-panel" data-testid="tool-panel" data-panel="builders">
      <header className="panel-header">
        <h2>{t('builders.title')}</h2>
        <button type="button" onClick={onClose} data-testid="panel-close">
          {t('common.close')}
        </button>
      </header>
      {!on ? (
        <p className="zone-note" data-testid="builders-off">{t(world.meta.mode === 'sandbox' ? 'builders.sandbox' : 'builders.off')}</p>
      ) : (
        <>
          <p className="zone-note" data-testid="builders-count">
            {t('builders.count', { free: free.length, n: teams.length })}
          </p>
          {queue.length > 0 ? (
            <>
              <p className="panel-title">{t('builders.waiting', { n: queue.length })}</p>
              <ul className="supply-list" data-testid="builders-line">
                {queue.map((job, at) => (
                  <li key={job.id} className="supply-row" data-testid={`builders-wait-${job.id}`}>
                    <span className="supply-main">
                      <strong>{at + 1}. {t(job.nameKey)}</strong>
                      <span className="supply-why">
                        {t(job.urgent ? 'builders.first' : 'builders.starts', { when: days(daysToStart(world, job.id, jobs) ?? 0) })}
                      </span>
                    </span>
                    <span className="supply-actions">
                      {at > 0 && !(queue[at - 1].urgent && !job.urgent) ? (
                        <button type="button" data-testid={`builders-up-${job.id}`} onClick={() => onUp(job)}>
                          {t('builders.up')}
                        </button>
                      ) : null}
                      {show(job)}
                      {world.builders.urgent.includes(job.id) ? null : (
                        <button type="button" data-testid={`builders-cancel-${job.id}`} onClick={() => onCancel(job)}>
                          {t('builders.cancel')}
                        </button>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          <ul className="supply-list" data-testid="builders-teams">
            {teams.filter((team) => team.job || idle).map((team) => {
              const job = team.job ? byId.get(team.job) : undefined;
              return (
                <li key={team.id} className="supply-row ok" data-testid={`builders-team-${team.id}`}>
                  <span className="supply-main">
                    <strong>{team.name ?? t(teamNameKey(team))}</strong>
                    <span className="supply-why">
                      {job ? t(`builders.does.${job.kind}`, { name: t(job.nameKey), left: days(job.left) }) : t('builders.idle')}
                    </span>
                  </span>
                  {job ? <span className="supply-actions">{show(job)}</span> : null}
                </li>
              );
            })}
          </ul>
          <p className="zone-note" data-testid="builders-private">{t('builders.private', { busy: own.busy, most: own.most })}</p>
          {teamCount(world) < BUILDERS.maxTeams ? (
            <p className="zone-note" data-testid="builders-more">
              {t('builders.more', { max: BUILDERS.maxTeams })}
            </p>
          ) : null}
        </>
      )}
      <div className="panel-actions">
        {on && free.length > 0 ? (
          <button type="button" data-testid="builders-idle" aria-expanded={idle} onClick={() => setIdle((value) => !value)}>
            {t(idle ? 'builders.hideIdle' : 'builders.showIdle', { n: free.length })}
          </button>
        ) : null}
        {on && yards < BUILDERS.yard.most ? (
          <button type="button" data-testid="builders-yard" onClick={onYard}>
            {t('builders.yard', { n: BUILDERS.yard.teams })}
          </button>
        ) : null}
        {world.meta.mode === 'sandbox' ? null : (
          <button type="button" data-testid="builders-switch" aria-pressed={on} onClick={() => onSwitch(!on)}>
            {t(on ? 'builders.switchOff' : 'builders.switchOn')}
          </button>
        )}
      </div>
    </section>
  );
}
