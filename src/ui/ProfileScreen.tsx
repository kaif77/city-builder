import { useTranslation } from 'react-i18next';
import { mapById } from '../engine/mapGen';
import {
  BADGES,
  nextRank,
  nextUp,
  ranksFor,
  type BadgeRow,
} from '../engine/achievements';
import type { Profile } from '../engine/profile';

interface Props {
  profile: Profile;
  onClose: () => void;
}

const number = new Intl.NumberFormat();

/** How a badge's bar reads: "1,204 of 2,000 people" (achievements.md §5). */
function progressText(badge: BadgeRow, profile: Profile, t: (key: string, vars?: Record<string, unknown>) => string): string {
  const value = badge.metric === 'campaigns.cleared'
    ? Object.values(profile.campaigns).filter((record) => record.cleared).length
    : badge.metric === 'campaigns.stars'
      ? Object.values(profile.campaigns).reduce((best, record) => Math.max(best, record.stars), 0)
      : readMetric(profile, badge.metric);
  if (badge.metric === 'maxTransitShare') {
    return t('achievement.progressShare', {
      value: `${Math.round(Math.min(1, value) * 100)}%`,
      target: `${Math.round(badge.target * 100)}%`,
    });
  }
  return t('achievement.progress', {
    value: number.format(Math.min(value, badge.target)),
    target: number.format(badge.target),
    unit: t(`achievement.unit.${badge.metric}`),
  });
}

function readMetric(profile: Profile, metric: string): number {
  const value = (profile.stats as unknown as Record<string, unknown>)[metric];
  if (Array.isArray(value)) return value.length;
  return typeof value === 'number' ? value : 0;
}

export function ProfileScreen({ profile, onClose }: Props) {
  const { t } = useTranslation();
  const earned = BADGES.filter((badge) => profile.achievements[badge.id]?.unlockedOn).length;
  const rank = ranksFor(earned);
  const upcoming = nextRank(earned);
  const next = nextUp(profile);
  const stars = Object.values(profile.campaigns).reduce((total, record) => total + record.stars, 0);

  return (
    <div className="overlay" role="dialog" aria-modal="true" data-testid="profile-screen">
      <div className="modal profile-modal">
        <header className="profile-header">
          <div>
            <h2 data-testid="profile-rank">{t(rank.nameKey)}</h2>
            <p className="profile-sub">
              {upcoming
                ? t('achievement.nextRank', { n: upcoming.badges - earned, rank: t(upcoming.nameKey) })
                : t('achievement.topRank')}
            </p>
          </div>
          <button type="button" onClick={onClose} data-testid="profile-close">
            {t('common.close')}
          </button>
        </header>

        <ul className="profile-totals" data-testid="profile-totals">
          <li>
            <span>{t('achievement.totalBadges')}</span>
            <strong>{earned} / {BADGES.length}</strong>
          </li>
          <li>
            <span>{t('achievement.totalMinutes')}</span>
            <strong>{number.format(profile.stats.minutesPlayed)}</strong>
          </li>
          <li>
            <span>{t('achievement.totalPeople')}</span>
            <strong>{number.format(profile.stats.bestPopulation)}</strong>
          </li>
          <li>
            <span>{t('achievement.totalCities')}</span>
            <strong>{number.format(profile.stats.citiesSaved)}</strong>
          </li>
          <li>
            <span>{t('achievement.totalStars')}</span>
            <strong>{stars}</strong>
          </li>
        </ul>

        <p className="profile-maps" data-testid="profile-maps">
          {t('achievement.mapsPlayed')}:{' '}
          {profile.stats.mapsPlayed.length === 0
            ? t('achievement.noMaps')
            : profile.stats.mapsPlayed
                .map((id) => {
                  const def = mapById(id);
                  return def ? t(def.nameKey) : id;
                })
                .join(' · ')}
        </p>

        {next ? (
          <p className="profile-next" data-testid="profile-next">
            {t('achievement.nextUp', { badge: t(next.badge.nameKey) })} —{' '}
            {progressText(next.badge, profile, t)}
          </p>
        ) : null}

        <ul className="badge-grid" data-testid="badge-grid">
          {BADGES.map((badge) => {
            const record = profile.achievements[badge.id];
            const unlocked = Boolean(record?.unlockedOn);
            const progress = record?.progress ?? 0;
            return (
              <li
                key={badge.id}
                className={unlocked ? 'badge-card unlocked' : 'badge-card'}
                data-testid="badge-card"
                data-badge-id={badge.id}
                data-unlocked={unlocked ? 'true' : 'false'}
              >
                <span className="badge-glyph" aria-hidden="true">
                  {unlocked ? '◆' : '◇'}
                </span>
                <strong>{t(badge.nameKey)}</strong>
                <span className="badge-desc">{t(badge.descKey)}</span>
                <span
                  className="badge-bar"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                  aria-label={t(badge.nameKey)}
                >
                  <span style={{ width: `${Math.round(progress * 100)}%` }} />
                </span>
                <span className="badge-progress">
                  {unlocked ? t('achievement.earnedOn', { date: record?.unlockedOn }) : progressText(badge, profile, t)}
                </span>
              </li>
            );
          })}
        </ul>
        <p className="zone-note">{t('achievement.sandboxNote')}</p>
      </div>
    </div>
  );
}
