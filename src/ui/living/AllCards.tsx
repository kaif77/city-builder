import { useTranslation } from 'react-i18next';
import type { Demand, DemandTypeId } from '../../engine/buildings';
import { DECOR_CARDS } from '../../engine/decor';
import { LANDMARK_CARDS } from '../../engine/landmarks';
import { PLACED_CARDS, cardMeasure, modelForCard, placedCapacity, placedPrice } from '../../engine/placedBuildings';
import { isLocked } from '../../engine/progression';
import { SERVICES, SERVICE_CARDS } from '../../engine/services';
import { UTILITY_CATEGORIES, utilityCards } from '../../engine/utilities';
import { bindingForAction } from '../hotkeys';
import { Icon } from './Icon';
import { GROUPS, type GroupId } from './groups';

export type PickedCard = { kind: 'placed' | 'service' | 'landmark' | 'decor' | 'utility'; cardId: string; category: string };

interface Card extends PickedCard {
  nameKey: string;
  price: number;
  from: boolean;
  line: string;
  picture: string | null;
  color?: string;
  unlockAt: number;
  unlockKey: string;
}

interface Props {
  group: GroupId;
  demand: Demand;
  residents: number;
  unlocked: string[];
  sandbox: boolean;
  formatMoney: (value: number) => string;
  onPick: (card: PickedCard) => void;
  /** A tab of a group whose tabs live in its one panel: the services and the supplies. */
  onTab: (id: string) => void;
  onClose: () => void;
}

const WANTED: Record<DemandTypeId, string> = { homes: 'all.wanted', shops: 'all.wantedShops', offices: 'all.wantedOffices', industry: 'all.wantedIndustry' };

/** Every card of one tool group in one place: the picture, the price and one useful line (hud-toolbar.md). */
export function AllCards({ group, demand, residents, unlocked, sandbox, formatMoney, onPick, onTab, onClose }: Props) {
  const { t } = useTranslation();
  const cards: Card[] = [];
  if (group === 'build') {
    for (const card of PLACED_CARDS) {
      const cells = card.default.w * card.default.d;
      const people = placedCapacity(card, cells, card.floors.default);
      const model = modelForCard(card.id);
      cards.push({
        kind: 'placed', cardId: card.id, category: card.categoryId, nameKey: card.nameKey, price: placedPrice(card, cells, card.floors.default), from: true,
        line: t(cardMeasure(card) === 'residents' ? 'place.people' : 'place.jobs', { n: people }), picture: model ?? null, unlockAt: card.unlockResidents, unlockKey: `placed:${card.id}`,
      });
    }
  }
  if (group === 'supplies') {
    for (const { id } of UTILITY_CATEGORIES) {
      for (const card of utilityCards(id)) {
        cards.push({
          kind: 'utility', cardId: card.id, category: id, nameKey: card.nameKey, price: card.cost, from: false,
          line: card.output === 0 ? t('utility.reach', { n: card.radiusTiles }) : t(id === 'power' ? 'utility.unitPower' : id === 'garbage' ? 'utility.unitGarbage' : 'utility.unitWater', { n: card.output }), picture: card.id, unlockAt: card.unlockResidents, unlockKey: `utility:${card.id}`,
        });
      }
    }
  }
  if (group === 'services' || group === 'green') {
    for (const card of SERVICE_CARDS) {
      if ((card.serviceId === 'parks') !== (group === 'green')) continue;
      cards.push({
        kind: 'service', cardId: card.id, category: card.serviceId, nameKey: card.nameKey, price: card.cost, from: false,
        line: t(card.capacityUnit === 'teams' ? 'builders.cardTeams' : 'service.places', { n: card.capacity }), picture: card.id, unlockAt: card.unlockResidents, unlockKey: `card:${card.id}`,
      });
    }
  }
  if (group === 'green') {
    for (const card of LANDMARK_CARDS) {
      cards.push({ kind: 'landmark', cardId: card.id, category: 'landmarks', nameKey: card.nameKey, price: card.cost, from: false, line: t('bar.landmarks'), picture: card.id, unlockAt: card.unlockResidents, unlockKey: `landmark:${card.id}` });
    }
    for (const card of DECOR_CARDS) {
      cards.push({ kind: 'decor', cardId: card.id, category: 'yard', nameKey: card.nameKey, price: card.price, from: false, line: t('bar.yard'), picture: null, color: card.color, unlockAt: 0, unlockKey: `decor:${card.id}` });
    }
  }
  const locked = (card: Card) => card.unlockAt > 0 && isLocked(unlocked, card.unlockKey, card.unlockAt, residents, sandbox);
  // What can be built now comes first; the order inside stays the panels' own.
  const sorted = [...cards.filter((card) => !locked(card)), ...cards.filter(locked)];
  const wanted = (Object.keys(WANTED) as DemandTypeId[]).reduce((best, type) => (demand[type] > demand[best] ? type : best), 'homes');
  const tabs: ReadonlyArray<{ id: string; nameKey: string }> = group === 'services' ? SERVICES : group === 'supplies' ? UTILITY_CATEGORIES : [];
  const hint = group !== 'build' ? t('all.hint') : demand[wanted] >= 1 ? t(WANTED[wanted], { n: Math.round(demand[wanted]) }) : t('all.wantedNone');

  return (
    <section className="tool-panel all-panel" data-testid="tool-panel" data-panel={`all-${group}`}>
      <header className="panel-header">
        <h2>{t(`living.wheel.${group}`)}</h2>
        {GROUPS[group].tabs.length === 1 ? <kbd className="place-hotkey">{bindingForAction(`tools.${GROUPS[group].tabs[0]}`) ?? ''}</kbd> : null}
        {tabs.length > 0 ? (
          <div className="group-tabs" role="group" aria-label={t(`living.wheel.${group}`)}>
            <button type="button" className="chip active" aria-pressed>
              {t('living.tabs.all')}
            </button>
            {tabs.map((tab) => (
              <button key={tab.id} type="button" className="chip" aria-pressed={false} data-testid={`all-tab-${tab.id}`} onClick={() => onTab(tab.id)}>
                {t(tab.nameKey)}
              </button>
            ))}
          </div>
        ) : null}
        <button type="button" className="place-icon-button" data-testid="panel-close" aria-label={t('common.close')} onClick={onClose}>
          <Icon id="close" />
        </button>
      </header>
      <div className="all-cards" data-testid="all-cards">
        {sorted.map((card) => {
          const shut = locked(card);
          return (
            <button key={`${card.kind}:${card.cardId}`} type="button" className={shut ? 'place-card locked' : 'place-card'} data-testid={`all-card-${card.cardId}`} data-locked={shut} onClick={() => onPick(card)}>
              <span className="place-thumb">
                {card.picture ? <img src={`${import.meta.env.BASE_URL}thumbs/${card.picture}.png`} alt="" loading="lazy" /> : <span className="decor-dot" aria-hidden="true" style={{ background: card.color, height: '26px' }} />}
              </span>
              <span className="place-name">{t(card.nameKey)}</span>
              <span className="place-price">{sandbox ? t('place.free') : card.from ? t('all.from', { price: formatMoney(card.price) }) : formatMoney(card.price)}</span>
              <span className="place-detail">{shut ? t('msg.lock.population', { n: card.unlockAt }) : card.line}</span>
            </button>
          );
        })}
      </div>
      <p className="terrain-live" data-testid="all-hint">
        {hint}
      </p>
    </section>
  );
}
