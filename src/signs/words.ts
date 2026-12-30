import type { TFunction } from 'i18next';
import signs from '../data/signs.json';
import { jobsOf, teamNameKey, teamsOn } from '../engine/builders';
import { siteProgress } from '../engine/buildings';
import type { CityWarning } from '../engine/cityWarnings';
import { engineReaches } from '../engine/fire';
import { CARE } from '../engine/growingCare';
import { LEVEL_RULES } from '../engine/levels';
import { serviceCard } from '../engine/services';
import { buildingSupplyInfo } from '../engine/supplyInfo';
import type { UtilityCategoryId } from '../engine/utilities';
import { repairPrice, WEAR } from '../engine/wear';
import type { TerrainWorld, TileCoord } from '../engine/world';
import { signKind, type SupplyPin } from '../render/supplyPins';
import { endSentence, say } from '../ui/sentence';
import { reasonOf } from '../ui/supplyReason';

/** What the button of a bubble opens: a panel, or the card of the building itself. */
export type SignFix = CityWarning['fix'] | { panel: 'card'; tile: TileCoord };
export interface SignWords {
  text: string;
  /** "And 2 more problems here." */
  more: string | null;
  fix: SignFix;
  label: string;
}

const UTILITIES = ['power', 'water', 'sewage', 'garbage'];
/** Causes that are the same for a whole group; "17 tiles away" is true for one building only. */
const SHARED = ['none', 'building', 'noRoad', 'full', 'weather', 'broken'];

/** The words of one sign: what is wrong, why, and what helps. Read from the city at that moment, never remembered. */
export function signWords(t: TFunction, world: TerrainWorld, pin: SupplyPin, warnings: readonly CityWarning[]): SignWords {
  const kind = signKind(pin);
  const n = pin.count;
  const many = n > 1;
  const building = world.buildings.find((item) => item.id === pin.buildingId);
  const plant = pin.plantId ? world.utilities.find((item) => item.id === pin.plantId) : undefined;
  const warning = warnings.find((item) => item.id === kind);
  const name = building ? t(building.nameKey) : '';
  const card: SignFix = building ? { panel: 'card', tile: building.cells[0] } : null;
  const form = (vars: Record<string, unknown> = {}) => t(`sign.${kind}.${many ? 'many' : 'one'}`, { n, ...vars });
  let text: string;
  let fix: SignFix = null;
  let label = '';

  if (UTILITIES.includes(kind)) {
    const row = building ? buildingSupplyInfo(world, building).rows.find((item) => item.kind === kind && !item.ok) : undefined;
    const why = row ? (many && (row.gap || !SHARED.includes(row.reason)) ? '' : reasonOf(row, t)) : t('sign.unknown');
    text = `${form()} ${why}`.trim();
    fix = { panel: 'utilities', tab: kind as UtilityCategoryId };
    label = t(kind === 'garbage' ? 'warn.fix.rubbishFull' : `warn.fix.no${kind[0].toUpperCase()}${kind.slice(1)}`);
  } else if (kind === 'broken' || kind === 'poor' || kind === 'worn') {
    const cost = plant ? repairPrice(world, plant).toLocaleString('en') : '';
    const vars = { name: plant ? t(plant.nameKey) : '', cost, percent: Math.round((1 - WEAR.poorOutput) * 100) };
    text = t(kind === 'worn' ? 'sign.worn' : kind === 'broken' ? 'warn.plantBroken.one' : 'warn.plantPoor.one', vars);
    fix = plant ? { panel: 'plant', id: plant.id } : null;
    label = t('warn.fix.plantBroken');
  } else if (kind === 'break') {
    text = plant ? t('warn.plantNoRoad.one', { name: t(plant.nameKey) }) : t('sign.gap');
    fix = { panel: 'roads' };
    label = t('warn.fix.plantNoRoad');
  } else if (kind === 'fire') {
    text = many || !building || engineReaches(world, building) ? form() : t('sign.fire.far');
  } else if (kind === 'ill') {
    text = t(many ? 'toast.healthLeftMany' : 'toast.healthLeft', { n, name });
    fix = { panel: 'services', tab: 'health' };
    label = t('sign.fix.ill');
  } else if (kind === 'rest') {
    text = t(many ? 'toast.deathcareUncollectedMany' : 'toast.deathcareUncollected', { n, name });
    fix = { panel: 'services', tab: 'deathcare' };
    label = t('sign.fix.rest');
  } else if (kind === 'emptying') {
    const days = LEVEL_RULES.decline.wrongZoneDays;
    text = many ? t('warn.emptying', { n, days }) : t('sign.emptying', { days: Math.max(1, days - (building?.wrongZoneDays ?? 0)) });
    fix = { panel: 'zones' };
    label = t('warn.fix.emptying');
  } else if (kind === 'declining' || kind === 'abandoned') {
    text = t(`toast.${kind}${many ? 'Many' : ''}`, { n, name });
    if (kind === 'abandoned') text = `${endSentence(text)} ${t('sign.abandonedWhy')}`;
  } else if (kind === 'smoke' || kind === 'tallFire') {
    text = form({ km: CARE.fire.nearMeters / 1000 });
    if (kind === 'tallFire') {
      fix = { panel: 'services', tab: 'fire' };
      label = t('warn.fix.tallFire');
    }
  } else if (kind === 'schoolFull') {
    const school = world.serviceById(pin.buildingId);
    text = t('warn.schoolFull.one', { name: school ? t(serviceCard(school.cardId)!.nameKey) : '' });
    fix = { panel: 'service', id: pin.buildingId };
    label = t('warn.fix.schoolFull');
  } else if (kind === 'wait' || kind === 'work') {
    const site = pin.siteId;
    if (site) {
      const job = jobsOf(world).find((item) => item.id === site);
      const team = teamsOn(world, site)[0];
      const vars = { percent: Math.round((job?.done ?? 0) * 100), team: team ? (team.name ?? t(teamNameKey(team))) : '', n: world.builders.queue.indexOf(site) + 1 };
      text = t(kind === 'wait' ? 'sign.wait.team' : team ? 'sign.work.team' : 'sign.work.helpers', vars);
    } else if (kind === 'wait') text = form();
    else text = many ? form() : t('sign.work.zone', { percent: building ? Math.round(siteProgress(building) * 100) : 0 });
    fix = { panel: 'builders' };
    label = t('sign.fix.work');
  } else if (warning) {
    // Roads, cemeteries and stopped rebuilding: the warning says it for the whole city already.
    text = say(t, warning);
    fix = kind === 'cemeteryFull' || kind === 'cemeteryLow' ? { panel: 'service', id: pin.buildingId } : warning.fix;
    label = t(`warn.fix.${kind}`);
  } else text = t('sign.unknown');

  if (!label && kind !== 'fire' && card) {
    fix = card;
    label = t('sign.fix.card');
  }
  const hidden = many ? 0 : (pin.hidden?.length ?? 0);
  return { text: endSentence(text), more: hidden === 0 ? null : t(hidden === 1 ? 'sign.more.one' : 'sign.more.many', { n: hidden }), fix, label };
}

/** The edge of a bubble or an arrow: red, amber, or the quiet colour of work. */
export const edgeOf = (pin: SupplyPin): string => (pin.stopped === 'soon' ? 'soon' : signs.order[signKind(pin)]);
