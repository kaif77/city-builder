import { useTranslation } from 'react-i18next';
import { lossAfter, NEED_RULES, NEEDS, type NeedId, type NeedStatus } from '../engine/cityNeeds';

interface Props {
  needs: NeedStatus[];
  residents: number;
  sandbox: boolean;
  onBuild: (need: NeedStatus) => void;
  onShow: (place: { x: number; z: number }) => void;
  onRefuse: (id: NeedId, refused: boolean) => void;
}

/** What people ask for as the city grows (`city-needs.md`): green, amber or red, and what each one is good for. */
export function NeedsTab({ needs, residents, sandbox, onBuild, onShow, onRefuse }: Props) {
  const { t } = useTranslation();
  const later = NEEDS.filter((item) => item.from > residents);
  const next = later.length > 0 ? later.filter((item) => item.from === later[0].from) : [];
  const time = (need: NeedStatus): string | null => {
    if (need.light !== 'red' || sandbox) return null;
    if (need.loss > 0) return `${t('needs.days', { n: need.days })} ${t('needs.costs', { n: need.loss })}`;
    const left = NEED_RULES.costAfterDays - need.days;
    return left > 0 && lossAfter(need.days) === 0 ? t('needs.soon', { n: left }) : null;
  };
  return (
    <div data-testid="needs-tab">
      <p className="zone-note">{t(sandbox ? 'needs.sandbox' : 'needs.hint')}</p>
      {needs.length === 0 ? <p className="zone-note">{t('needs.empty', { n: NEEDS[0].from })}</p> : null}
      <ul className="supply-list">
        {needs.map((need) => {
          const { id, kind } = need.def;
          const key = kind === 'bus' && need.state === 'met' ? 'metBus' : need.state;
          const when = time(need);
          return (
            <li key={id} className="supply-row need-row" data-testid={`need-${id}`} data-light={need.light} data-state={need.state}>
              <span className={`need-light ${need.light}`} role="img" aria-label={t(`needs.light.${need.light}`)}>
                {need.light === 'green' ? '✓' : need.light === 'amber' ? '~' : '!'}
              </span>
              <span className="supply-main">
                <strong>{t(`needs.name.${id}`)}</strong> {t(`needs.state.${key}`, { percent: Math.floor(need.share * 100) })}
                {when ? <span className="supply-why">{when}</span> : null}
                {need.refused && need.light === 'red' && !sandbox ? <span className="supply-why">{t('needs.refused')}</span> : null}
                <span className="supply-why">{t(`needs.good.${id}`)}</span>
              </span>
              <span className="supply-actions">
                {need.building ? (
                  <button type="button" data-testid={`need-show-${id}`} onClick={() => onShow({ x: Math.floor((need.building!.x0 + need.building!.x1) / 2), z: Math.floor((need.building!.z0 + need.building!.z1) / 2) })}>
                    {t('needs.show')}
                  </button>
                ) : null}
                {need.light !== 'green' && need.state !== 'building' ? (
                  <button type="button" className="primary" data-testid={`need-build-${id}`} onClick={() => onBuild(need)}>
                    {t(kind === 'bus' ? 'needs.line' : need.building ? 'needs.more' : 'needs.build')}
                  </button>
                ) : null}
                {need.light === 'red' && !sandbox ? (
                  <button type="button" data-testid={`need-refuse-${id}`} aria-pressed={need.refused} onClick={() => onRefuse(id, !need.refused)}>
                    {t(need.refused ? 'needs.ask' : 'needs.refuse')}
                  </button>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
      {next.length > 0 ? (
        <p className="zone-note" data-testid="needs-next">
          {t('needs.next', { n: next[0].from.toLocaleString('en'), list: next.map((item) => t(`needs.name.${item.id}`)).join(', ') })}
        </p>
      ) : null}
    </div>
  );
}
