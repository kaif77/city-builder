import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BUILDERS, NAME_MOST, buildersOn, canSendSecond, notBegun, starsOf, teamsOn, daysToStart, jobsOf, outfits, privateBuilders, teamCount, teamNameKey, teamsOf, type Job } from '../engine/builders';
import type { Outfit } from '../engine/buildersState';
import type { TerrainWorld } from '../engine/world';

interface Props {
  world: TerrainWorld;
  onShow: (job: Job) => void;
  onUp: (job: Job) => void;
  onCancel: (job: Job) => void;
  onSecond: (job: Job, send: boolean) => void;
  /** False when another team already has that name. */
  onRename: (id: number, name: string) => boolean;
  onDress: (id: number, outfit: Outfit | null) => void;
  onCareful: (careful: boolean) => void;
  onSwitch: (on: boolean) => void;
  onYard: () => void;
  onClose: () => void;
}

/** The builders: what every team does, what waits for one, and how the city gets more of them (builder-teams.md §5). */
export function BuildersPanel({ world, onShow, onUp, onCancel, onSecond, onRename, onDress, onCareful, onSwitch, onYard, onClose }: Props) {
  const { t } = useTranslation();
  const [idle, setIdle] = useState(false);
  const wardrobe = outfits(world);
  const [naming, setNaming] = useState<{ id: number; name: string; taken?: boolean } | null>(null);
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
                      {world.builders.urgent.includes(job.id) || (job.kind === 'project' && !notBegun(world, job.id)) ? null : (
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
                    {naming?.id === team.id ? (
                      <form
                        className="team-name"
                        onSubmit={(event) => {
                          event.preventDefault();
                          if (onRename(team.id, naming.name)) setNaming(null);
                          else setNaming({ ...naming, taken: true });
                        }}
                      >
                        <input
                          autoFocus
                          aria-label={t('builders.name.label')}
                          data-testid="team-name-input"
                          maxLength={NAME_MOST}
                          value={naming.name}
                          placeholder={t(teamNameKey(team))}
                          onChange={(event) => setNaming({ id: team.id, name: event.target.value })}
                          onKeyDown={(event) => {
                            event.stopPropagation();
                            if (event.key === 'Escape') setNaming(null);
                          }}
                        />
                        <button type="submit" data-testid="team-name-save">{t('builders.name.save')}</button>
                        {naming.taken ? <span className="supply-why" role="alert" data-testid="team-name-taken">{t('builders.name.taken')}</span> : null}
                      </form>
                    ) : (
                      <strong>
                        {team.name ?? t(teamNameKey(team))}
                        {starsOf(team) > 0 ? (
                          <span className="team-stars" role="img" aria-label={t('builders.stars', { n: starsOf(team) })} data-testid={`team-stars-${team.id}`}>
                            {' '}{'★'.repeat(starsOf(team))}
                          </span>
                        ) : null}
                      </strong>
                    )}
                    {idle && wardrobe.open.length > 0 ? (
                      <label className="supply-why">
                        {t('builders.outfit.label')}{' '}
                        <select data-testid={`team-outfit-${team.id}`} value={team.outfit ?? ''} onChange={(event) => onDress(team.id, (event.target.value || null) as Outfit | null)}>
                          <option value="">{t('builders.outfit.none')}</option>
                          {wardrobe.open.map((outfit) => (
                            <option key={outfit} value={outfit}>
                              {t(`builders.outfit.${outfit}`)}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null}
                    {team.gold ? <span className="supply-why" data-testid={`team-gold-${team.id}`}>{t('builders.gold')}</span> : null}
                    <span className="supply-why">
                      {job ? t(`builders.does.${job.kind}`, { name: t(job.nameKey), left: days(job.left) }) : t('builders.idle')}
                    </span>
                  </span>
                  <span className="supply-actions">
                    {naming?.id === team.id ? null : (
                      <button type="button" data-testid={`team-rename-${team.id}`} onClick={() => setNaming({ id: team.id, name: team.name ?? '' })}>
                        {t('builders.name.change')}
                      </button>
                    )}
                    {job ? show(job) : null}
                    {job && canSendSecond(world, job) ? (
                      <button type="button" data-testid={`builders-second-${job.id}`} onClick={() => onSecond(job, true)}>
                        {t('builders.second.short')}
                      </button>
                    ) : null}
                    {job && job.kind !== 'project' && teamsOn(world, job.id)[1] === team ? (
                      <button type="button" data-testid={`builders-back-${job.id}`} onClick={() => onSecond(job, false)}>
                        {t('builders.second.back')}
                      </button>
                    ) : null}
                  </span>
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
          {wardrobe.next ? <p className="zone-note" data-testid="builders-outfits">{t('builders.outfit.next', { n: wardrobe.next })}</p> : null}
        </>
      )}
      {on ? (
        <label className="zone-note">
          <input type="checkbox" data-testid="builders-careful" checked={world.builders.careful} onChange={(event) => onCareful(event.target.checked)} /> {t('builders.careful')}
        </label>
      ) : null}
      <div className="panel-actions">
        {on ? (
          <button type="button" data-testid="builders-idle" aria-expanded={idle} onClick={() => setIdle((value) => !value)}>
            {t(idle ? 'builders.hideIdle' : 'builders.showIdle')}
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
