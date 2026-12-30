import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BUILDERS, NAME_MOST, buildersOn, canSendSecond, notBegun, starsOf, teamsOn, daysToStart, jobsOf, outfits, privateBuilders, teamCount, teamNameKey, teamsOf, type Job } from '../engine/builders';
import type { Outfit } from '../engine/buildersState';
import type { CityWarning } from '../engine/cityWarnings';
import { workList, type WorkRow } from '../engine/workList';
import type { TerrainWorld, TileCoord } from '../engine/world';
import { say } from './sentence';

interface Props {
  world: TerrainWorld;
  onShow: (job: Job) => void;
  onPlace: (tile: TileCoord) => void;
  onFix: (fix: CityWarning['fix']) => void;
  onResume: (id: string) => void;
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

/** How far something is, as a bar with its number. */
function WorkBar({ done, name }: { done: number; name: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, done)) * 100);
  return (
    <span className="work-progress">
      <span className="stage-bar work-bar" role="progressbar" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
        <span style={{ width: `${percent}%` }} />
      </span>
      <span className="work-percent">{percent} %</span>
    </span>
  );
}

/** The builders: what every team does, what waits for one, and how the city gets more of them (builder-teams.md §5). */
export function BuildersPanel({ world, onShow, onPlace, onFix, onResume, onUp, onCancel, onSecond, onRename, onDress, onCareful, onSwitch, onYard, onClose }: Props) {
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
  const work = workList(world);
  // Each click on Show goes to the next place of that row.
  const [step, setStep] = useState<Record<string, number>>({});
  const total = (rows: WorkRow[]) => rows.reduce((sum, row) => sum + row.n, 0);
  const rowsOf = (rows: WorkRow[], look = '') =>
    rows.map((row) => {
      const at = (step[row.id] ?? 0) % row.places.length;
      return (
        <li key={row.id} className={`supply-row ${look}`} data-testid={`work-${row.id}`}>
          <span className="supply-main">
            <strong>
              {say(t, row.title)} · {row.n}
            </strong>
            <span className="supply-why">{say(t, row.line)}</span>
            {row.progress === undefined ? null : <WorkBar done={row.progress} name={say(t, row.title)} />}
          </span>
          <span className="supply-actions">
            <button
              type="button"
              data-testid={`work-show-${row.id}`}
              onClick={() => {
                setStep((steps) => ({ ...steps, [row.id]: at + 1 }));
                onPlace(row.places[at]);
              }}
            >
              {row.places.length > 1 ? t('messages.showNext', { at: at + 1, n: row.places.length }) : t('common.show')}
            </button>
            {row.fix ? (
              <button type="button" data-testid={`work-fix-${row.id}`} onClick={() => onFix(row.fix)}>
                {t('warn.fix.rebuildStopped')}
              </button>
            ) : null}
            {row.resume ? (
              <button type="button" data-testid={`work-resume-${row.id}`} onClick={() => onResume(row.resume!)}>
                {t('builders.project.resume')}
              </button>
            ) : null}
          </span>
        </li>
      );
    });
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
        </>
      )}
      <p className="panel-title" data-testid="work-working">{t('builders.work.working', { n: teams.filter((team) => team.job).length + total(work.working) })}</p>
      {on ? (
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
                    {job ? <WorkBar done={job.done} name={t(job.nameKey)} /> : null}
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
      ) : null}
      {work.working.length > 0 ? <ul className="supply-list" data-testid="work-working-list">{rowsOf(work.working, 'ok')}</ul> : null}
      <p className="panel-title" data-testid="work-waiting">{t('builders.work.waiting', { n: queue.length + total(work.waiting) })}</p>
      {queue.length > 0 ? (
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
      ) : null}
      {work.waiting.length > 0 ? <ul className="supply-list" data-testid="work-waiting-list">{rowsOf(work.waiting)}</ul> : null}
      <p className="panel-title" data-testid="work-stopped">{t('builders.work.stopped', { n: total(work.stopped) })}</p>
      {work.stopped.length > 0 ? <ul className="supply-list" data-testid="work-stopped-list">{rowsOf(work.stopped, 'problem')}</ul> : null}
      {on ? (
        <>
          <p className="zone-note" data-testid="builders-private">{t('builders.private', { busy: own.busy, most: own.most })}</p>
          {own.replacing > 0 ? <p className="zone-note" data-testid="builders-replacing">{t('builders.replacing', { n: own.replacing })}</p> : null}
          {teamCount(world) < BUILDERS.maxTeams ? (
            <p className="zone-note" data-testid="builders-more">
              {t('builders.more', { max: BUILDERS.maxTeams })}
            </p>
          ) : null}
          {wardrobe.next ? <p className="zone-note" data-testid="builders-outfits">{t('builders.outfit.next', { n: wardrobe.next })}</p> : null}
        </>
      ) : null}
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
