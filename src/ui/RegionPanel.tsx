import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { IndustryReport } from '../engine/industry';
import {
  DEAL,
  JOINT_PROJECT,
  type DealRecord,
  type RegionReport,
  type ResourceId,
  type TownReport,
} from '../engine/region';
import type { ModeId } from '../engine/world';
import { MANAGER_RULES, type ManagerReport, type ShortfallCount } from '../engine/manager';

/**
 * The Region panel (R) — Phase 9, pieces P-9.4 to P-9.6.
 *
 * Four tabs. **Towns** holds one card per neighbour: mood, score with the reasons that moved it,
 * population, tax, the cross-border commute, the news event they are living through and a joint
 * project to chip in on. **Deals** is the player's own trade: each resource shows what we can spare,
 * a stepper and a Sell / Hand over button. **Industry** reads the chain report (goods, shelves,
 * imports). **Manager** is honest about belonging to a later phase.
 *
 * Every number here comes from `region.ts` or `industry.ts` — the panel never recomputes a price.
 */

export type RegionTab = 'towns' | 'deals' | 'industry' | 'manager';

interface Props {
  report: RegionReport;
  industry: IndustryReport;
  mode: ModeId;
  residents: number;
  /** The district manager (Phase 13B): its state, what it buys, and the districts it may serve. */
  manager: ManagerReport;
  managerShortfall: ShortfallCount | null;
  districts: Array<{ id: number; name: string }>;
  onHireManager: (districtId: number) => void;
  onReturnManager: () => void;
  formatMoney: (value: number) => string;
  onAccept: (dealId: string) => void;
  onDecline: (dealId: string) => void;
  onChipIn: (townId: string) => void;
  onDeclineProject: (townId: string) => void;
  onContract: (resource: ResourceId, amount: number) => void;
  onClose: () => void;
}

/** The approved joint-project growth share, shown on every project card (spec §2). */
const PROJECT_GROWTH = JOINT_PROJECT.growthPercent;

const MOOD_GLYPH: Record<string, string> = { friendly: '☺', neutral: '·', unfriendly: '☹' };

function TownCard({
  town,
  formatMoney,
  onChipIn,
  onDeclineProject,
  onTrade,
}: {
  town: TownReport;
  formatMoney: (value: number) => string;
  onChipIn: (id: string) => void;
  onDeclineProject: (id: string) => void;
  onTrade: () => void;
}) {
  const { t } = useTranslation();
  return (
    <article className="region-town" data-testid={`town-${town.id}`}>
      <header className="region-town-head">
        <div>
          <h3>{t(town.nameKey)}</h3>
          <p className="zone-note">{t(town.roleKey)}</p>
        </div>
        <div className="region-town-actions">
          <span className={`region-mood ${town.mood}`} data-testid={`town-mood-${town.id}`}>
            {MOOD_GLYPH[town.mood]} {t(`region.mood.${town.mood}`)}
          </span>
          <button type="button" className="region-trade-link" onClick={onTrade} data-testid={`town-trade-${town.id}`}>
            {t('region.trade.open')}
          </button>
        </div>
      </header>
      <div className="region-town-facts">
        <span>{t('region.population', { n: town.population, target: town.target })}</span>
        <span>{t('region.tax', { rate: town.taxRate })}</span>
        <span data-testid={`town-score-${town.id}`}>{t('region.score', { score: town.score })}</span>
      </div>
      <p className="zone-note" data-testid={`town-commute-${town.id}`}>
        {town.commutersIn > 0
          ? t('region.commute.in', { n: town.commutersIn })
          : town.commutersOut > 0
            ? t('region.commute.out', { n: town.commutersOut })
            : t('region.commute.none')}
      </p>
      {town.event ? (
        <p className="region-event" data-testid={`town-event-${town.id}`}>
          {t(`region.event.${town.event.id}`)} · {t('region.event.days', { n: town.event.daysLeft })}
        </p>
      ) : null}
      {town.reasons.length > 0 ? (
        <ul className="region-reasons" data-testid={`town-reasons-${town.id}`}>
          {town.reasons.slice().reverse().map((reason, index) => (
            <li key={`${reason.key}-${reason.day}-${index}`}>
              {t(reason.key)} <span className={reason.amount < 0 ? 'bad' : 'good'}>{reason.amount > 0 ? '+' : ''}{reason.amount}</span>
            </li>
          ))}
        </ul>
      ) : null}
      {town.project ? (
        <div className="region-project" data-testid={`town-project-${town.id}`}>
          <strong>{t('region.project.title')}</strong>
          <p className="zone-note" data-testid={`project-growth-${town.id}`}>
            {t('region.project.growth', { n: PROJECT_GROWTH })}
          </p>
          {town.project.state === 'offered' ? (
            <>
              <p>{t('region.project.offer', { town: t(town.nameKey), cost: formatMoney(town.project.cost) })}</p>
              <div className="region-actions">
                <button type="button" className="primary" onClick={() => onChipIn(town.id)} data-testid={`project-chip-${town.id}`}>
                  {t('region.project.chipIn')}
                </button>
                <button type="button" onClick={() => onDeclineProject(town.id)} data-testid={`project-decline-${town.id}`}>
                  {t('region.project.decline')}
                </button>
              </div>
            </>
          ) : town.project.state === 'running' ? (
            <p>{t('region.project.running', { n: town.project.daysLeft })}</p>
          ) : (
            <p>{t('region.project.done')}</p>
          )}
        </div>
      ) : null}
    </article>
  );
}

function DealRow({
  deal,
  townName,
  formatMoney,
  onAccept,
  onDecline,
}: {
  deal: DealRecord;
  townName: string;
  formatMoney: (value: number) => string;
  onAccept: (id: string) => void;
  onDecline: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="region-deal" data-testid={`deal-${deal.id}`}>
      <p>
        {deal.state === 'offered'
          ? t('region.deal.offer', {
              town: townName,
              amount: deal.amount,
              unit: t(`region.unit.${deal.resource}`),
              resource: t(`region.resource.${deal.resource}`),
              days: deal.days,
              price: formatMoney(deal.price),
            })
          : deal.state === 'running'
            ? `${townName} · ${deal.amount} ${t(`region.unit.${deal.resource}`)} · ${formatMoney(deal.price)} · ${t('region.deal.running', { n: deal.daysLeft })}`
            : t(`region.deal.${deal.state === 'completed' ? 'completed' : deal.state === 'declined' ? 'declined' : 'expired'}`)}
      </p>
      {deal.state === 'offered' ? (
        <div className="region-actions">
          <button type="button" className="primary" onClick={() => onAccept(deal.id)} data-testid={`deal-help-${deal.id}`}>
            {t('region.deal.help')}
          </button>
          <button type="button" onClick={() => onDecline(deal.id)} data-testid={`deal-decline-${deal.id}`}>
            {t('region.deal.decline')}
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function RegionPanel({
  report,
  industry,
  mode,
  residents,
  manager,
  managerShortfall,
  districts,
  onHireManager,
  onReturnManager,
  formatMoney,
  onAccept,
  onDecline,
  onChipIn,
  onDeclineProject,
  onContract,
  onClose,
}: Props) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<RegionTab>('towns');
  const sandbox = mode === 'sandbox';

  return (
    <section className="tool-panel region-panel" data-testid="tool-panel" data-panel="region">
      <header className="panel-header">
        <div className="place-title">
          <h2>{t('region.title')}</h2>
        </div>
        <button type="button" className="panel-close" onClick={onClose} data-testid="region-close">
          {t('common.close')}
        </button>
      </header>
      <p className="zone-note">{t('region.subtitle')}</p>
      <div className="brush-row" role="tablist" aria-label={t('region.title')}>
        {(['towns', 'deals', 'industry', 'manager'] as RegionTab[]).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? 'brush active' : 'brush'}
            onClick={() => setTab(id)}
            data-testid={`region-tab-${id}`}
          >
            {t(`region.tabs.${id}`)}
          </button>
        ))}
      </div>

      {tab === 'towns' ? (
        <div className="region-body" data-testid="region-towns">
          {report.towns.map((town) => (
            <TownCard
              key={town.id}
              town={town}
              formatMoney={formatMoney}
              onChipIn={onChipIn}
              onDeclineProject={onDeclineProject}
              onTrade={() => setTab('deals')}
            />
          ))}
          <h3 className="loan-heading">{t('region.deal.title')}</h3>
          {report.offers.length === 0 && report.deals.length === 0 ? (
            <p className="zone-note" data-testid="region-no-deals">{t('region.deal.none')}</p>
          ) : (
            <>
              {report.offers.map((deal) => (
                <DealRow
                  key={deal.id}
                  deal={deal}
                  townName={t(report.towns.find((town) => town.id === deal.townId)?.nameKey ?? 'region.title')}
                  formatMoney={formatMoney}
                  onAccept={onAccept}
                  onDecline={onDecline}
                />
              ))}
              {report.deals.map((deal) => (
                <DealRow
                  key={deal.id}
                  deal={deal}
                  townName={t(report.towns.find((town) => town.id === deal.townId)?.nameKey ?? 'region.title')}
                  formatMoney={formatMoney}
                  onAccept={onAccept}
                  onDecline={onDecline}
                />
              ))}
            </>
          )}
        </div>
      ) : null}

      {tab === 'deals' ? (
        <div className="region-body" data-testid="region-deals">
          <p className="zone-note">{t('region.dealsTab.hint')}</p>
          <p className="zone-note" data-testid="deals-edge">
            {report.trade.linked ? t('region.trade.linked') : t('region.dealsTab.edge')}
          </p>
          {report.trade.spare.map((row) => {
            const contract = report.trade.contracts.find((item) => item.resource === row.resource)?.amount ?? 0;
            const base = (DEAL.basePrice as Record<ResourceId, number>)[row.resource] * DEAL.priceMultiplier;
            // A hand-over follows Tough's import multiplier, exactly as the ledger charges it.
            const price = contract < 0 && mode === 'tough' ? base * DEAL.toughImportMultiplier : base;
            const dayAmount = contract * price;
            return (
              <div className="region-contract" key={row.resource} data-testid={`contract-${row.resource}`}>
                <div className="region-contract-head">
                  <strong>{t(`region.resource.${row.resource}`)}</strong>
                  <span className="zone-note">
                    {row.spare > 0
                      ? t('region.dealsTab.spare', { n: row.available, unit: t(`region.unit.${row.resource}`) })
                      : t('region.dealsTab.shortage', { n: row.shortage, unit: t(`region.unit.${row.resource}`) })}
                  </span>
                </div>
                <p className="region-contract-amount" data-testid={`contract-amount-${row.resource}`}>
                  {contract === 0
                    ? t('region.dealsTab.none')
                    : t('region.dealsTab.perDay', { amount: formatMoney(Math.abs(dayAmount)) })}
                </p>
                <div className="region-actions">
                  <button type="button" onClick={() => onContract(row.resource, contract - DEAL.stepperLarge)}>
                    {t('region.dealsTab.large')}
                  </button>
                  <button type="button" onClick={() => onContract(row.resource, contract - DEAL.stepperSmall)}>
                    {t('region.dealsTab.small')}
                  </button>
                  <button type="button" onClick={() => onContract(row.resource, contract + DEAL.stepperSmall)}>
                    {t('region.dealsTab.smallPlus')}
                  </button>
                  <button type="button" onClick={() => onContract(row.resource, contract + DEAL.stepperLarge)}>
                    {t('region.dealsTab.largePlus')}
                  </button>
                  <button
                    type="button"
                    className="primary"
                    disabled={row.available <= 0}
                    onClick={() => onContract(row.resource, contract + DEAL.stepperSmall)}
                    data-testid={`contract-sell-${row.resource}`}
                  >
                    {t('region.dealsTab.sell')}
                  </button>
                  <button
                    type="button"
                    disabled={row.shortage <= 0}
                    onClick={() => onContract(row.resource, contract - DEAL.stepperSmall)}
                    data-testid={`contract-hand-${row.resource}`}
                  >
                    {t('region.dealsTab.handOver')}
                  </button>
                </div>
              </div>
            );
          })}
          <h3 className="loan-heading">{t('region.trade.title')}</h3>
          <p className="zone-note" data-testid="region-trade-net">
            {report.trade.linked ? t('region.trade.linked') : t('region.trade.unlinked')} ·{' '}
            {t('region.trade.net', { amount: formatMoney(report.trade.netPerDay) })}
          </p>
        </div>
      ) : null}

      {tab === 'industry' ? (
        <div className="region-body" data-testid="region-industry">
          <p className="zone-note">{t('industry.subtitle')}</p>
          <div className="region-industry-summary">
            <span data-testid="industry-stock">
              {t('industry.report.stock')}: <strong>{Math.round(industry.stock)}</strong>
            </span>
            <span>{t('industry.report.shops')}: <strong>{industry.shops}</strong></span>
            <span data-testid="industry-demand">{t('industry.report.demand', { n: industry.shopDemandPerDay })}</span>
          </div>
          <p className={industry.shelvesEmpty ? 'region-blocked' : 'zone-note'} data-testid="industry-shelves">
            {industry.shelvesEmpty ? t('industry.report.empty') : t('industry.report.full')}
          </p>
          <p className="zone-note">{t('industry.report.imports', { amount: formatMoney(industry.importCostPerDay) })}</p>
          <h3 className="loan-heading">{t('industry.report.chains')}</h3>
          {industry.chains.map((chain) => (
            <div className="region-chain" key={chain.id} data-testid={`chain-${chain.id}`}>
              <strong>{t(`industry.chain.${chain.id}`)}</strong>
              <span className="zone-note">
                {t('industry.report.made', { n: Math.round(chain.outputPerDay * 10) / 10 })} ·{' '}
                {t('industry.report.raw', { n: Math.round(chain.rawPerDay) })}
              </span>
              {chain.depleted ? <span className="bad">{t('industry.report.depleted')}</span> : null}
              {chain.rawBuildings === 0 && chain.processors > 0 ? (
                <span className="bad">{t('industry.report.noRaw', { resource: t('industry.report.raw') })}</span>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {tab === 'manager' ? (
        <div className="region-body" data-testid="region-manager">
          <h3 className="loan-heading">{t('region.manager.title')}</h3>
          {sandbox ? (
            // Hiring is refused in Sandbox, so neither the 6,000 gate nor a fee is shown there.
            <p className="zone-note" data-testid="manager-sandbox">
              {t('msg.manager.sandbox')}
            </p>
          ) : !manager.unlocked ? (
            <>
              <p className="zone-note" data-testid="manager-locked">
                {t('region.manager.locked', { n: MANAGER_RULES.unlockResidents.toLocaleString('en-US') })}
              </p>
              <p className="zone-note" data-testid="manager-progress">
                {t('region.manager.progress', {
                  n: residents.toLocaleString('en-US'),
                  target: MANAGER_RULES.unlockResidents.toLocaleString('en-US'),
                })}
              </p>
            </>
          ) : manager.hired ? (
            <>
              <p className="zone-note" data-testid="manager-hired">
                {t('region.manager.hired', { name: manager.districtName ?? '' })}
              </p>
              <p className="zone-note" data-testid="manager-fee">
                {t('region.manager.fee', {
                  percent: manager.feePercent,
                  days: MANAGER_RULES.periodDays,
                  min: formatMoney(MANAGER_RULES.minFee),
                })}
              </p>
              <p className="zone-note" data-testid="manager-next-fee">
                {t('region.manager.nextFee', { n: manager.nextFeeIn })}
              </p>
              <p className="zone-note">{t('region.manager.covered', { name: manager.districtName ?? '' })}</p>
              {managerShortfall ? (
                <p className="zone-note" data-testid="manager-shortfall">
                  {t('region.manager.shortfall', {
                    power: managerShortfall.powerShort,
                    water: managerShortfall.waterShort,
                  })}
                </p>
              ) : null}
              <button type="button" data-testid="manager-return" onClick={onReturnManager}>
                {t('region.manager.return')}
              </button>
            </>
          ) : (
            <>
              <p className="zone-note" data-testid="manager-note">{t('region.manager.note')}</p>
              <p className="zone-note" data-testid="manager-buy-note">{t('region.manager.buyNote')}</p>
              <p className="zone-note">
                {t('region.manager.fee', {
                  percent: manager.feePercent,
                  days: MANAGER_RULES.periodDays,
                  min: formatMoney(MANAGER_RULES.minFee),
                })}
              </p>
              {districts.length === 0 ? (
                <p className="zone-note" data-testid="manager-no-districts">
                  {t('region.manager.noDistricts')}
                </p>
              ) : (
                <>
                  <p className="zone-note">{t('region.manager.pick')}</p>
                  <div className="region-actions">
                    {districts.map((district) => (
                      <button
                        key={district.id}
                        type="button"
                        className="primary"
                        data-testid={`manager-hire-${district.id}`}
                        onClick={() => onHireManager(district.id)}
                      >
                        {t('region.manager.hire', { name: district.name })}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </>
          )}
        </div>
      ) : null}

      {sandbox && tab !== 'manager' ? <p className="zone-note">{t('region.sandbox')}</p> : null}
    </section>
  );
}
