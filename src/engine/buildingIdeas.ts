import data from '../data/buildingIdeas.json';
import { markUrgent } from './builders';
import type { Command } from './commands';
import { educationReport, levelOfCard } from './education';
import { cityCoverage, SERVICE_RULES, serviceCard, type ServiceRecord } from './services';
import { solveUtilities, utilityCard, type UtilityRecord } from './utilities';
import type { TerrainWorld } from './world';

/**
 * Each building's own idea (`docs/specs/building-ideas.md`): a power store for snowy days, bigger classes in a
 * full school, a full landfill that becomes a park. The cemetery's is in `deathcare.ts`, the rest are
 * questions in `decisions.ts`.
 */
export const IDEAS = data;

const money = (value: number) => Math.round(value * 100) / 100;
const pay = (world: TerrainWorld, price: number) => {
  if (world.treasury !== null) world.treasury = money(world.treasury - price);
};
export const canPay = (world: TerrainWorld, price: number): boolean => world.treasury === null || price <= world.treasury;
const affordable = (world: TerrainWorld, price: number): ReturnType<NonNullable<Command['canRedo']>> =>
  canPay(world, price) ? { ok: true } : { ok: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: price } };

/** A change to one building that costs money once and can be undone. */
export function ideaCommand(world: TerrainWorld, labelKey: string, price: number, apply: () => void, revert: () => void, canUndo: () => boolean = () => true): Command | null {
  if (!canPay(world, price)) return null;
  return {
    labelKey,
    moneyDelta: -price,
    canUndo: () => (canUndo() ? { ok: true } : { ok: false, reasonKey: 'msg.undo.blockedByLater' }),
    canRedo: () => affordable(world, price),
    do: () => {
      apply();
      pay(world, price);
    },
    undo: () => {
      revert();
      pay(world, -price);
    },
  };
}

// --- Power: store what is left over for a snowy day ---------------------------------------------------------

const STORE = data.powerStore;
export const canStore = (record: UtilityRecord): boolean => record.categoryId === 'power' && (utilityCard(record.cardId)?.output ?? 0) > 0;
export const storeRoom = (record: UtilityRecord): number => (utilityCard(record.cardId)?.output ?? 0) * STORE.giveShare * STORE.hoursFull;
export const storePrice = (world: TerrainWorld, record: UtilityRecord): number => (world.treasury === null ? 0 : Math.round(((utilityCard(record.cardId)?.cost ?? 0) * STORE.priceShare) / 50) * 50);

export function storeCommand(world: TerrainWorld, record: UtilityRecord): Command | null {
  if (!canStore(record) || record.store) return null;
  return ideaCommand(world, 'cmd.powerStore', storePrice(world, record), () => {
    record.store = { charge: 0, giving: 0 };
    world.touchUtilities();
  }, () => {
    delete record.store;
    world.touchUtilities();
  });
}

const stores = (world: TerrainWorld) => world.utilities.filter((record) => record.store && record.state === 'running');

/** One or more game hours: spare power goes in; when the city is short, it comes out again. */
export function advanceStores(world: TerrainWorld, hours: number): boolean {
  const list = stores(world);
  if (list.length === 0 || hours <= 0) return false;
  let changed = false;
  for (let hour = 0; hour < Math.min(hours, 48); hour += 1) {
    const { supply, demand } = solveUtilities(world).power;
    const plants = supply - list.reduce((sum, record) => sum + record.store!.giving, 0);
    let short = demand - plants;
    let spare = -short;
    let moved = false;
    for (const record of list) {
      const store = record.store!;
      const output = utilityCard(record.cardId)?.output ?? 0;
      const giving = short > 1e-6 ? Math.min(output * STORE.giveShare, short, store.charge) : 0;
      if (giving > 0) {
        store.charge = Math.max(0, store.charge - giving);
        short -= giving;
      } else if (spare > 1e-6) {
        const into = Math.min(output * STORE.fillShare, spare, storeRoom(record) - store.charge);
        store.charge += into;
        spare -= into;
      }
      if (Math.abs(giving - store.giving) > 1e-6) {
        store.giving = giving;
        moved = true;
      }
    }
    if (moved) {
      world.touchUtilities();
      changed = true;
    }
  }
  return changed;
}

export function applySavedStore(raw: unknown, record: UtilityRecord): void {
  if (!raw || typeof raw !== 'object' || !canStore(record)) return;
  const charge = Number((raw as { charge?: unknown }).charge);
  record.store = { charge: Number.isFinite(charge) ? Math.min(storeRoom(record), Math.max(0, charge)) : 0, giving: 0 };
}

// --- School: bigger classes ---------------------------------------------------------------------------------

const CLASSES = data.biggerClasses;
export const isSchool = (record: ServiceRecord): boolean => levelOfCard(record.cardId) >= 0;
export const classesPrice = (world: TerrainWorld, record: ServiceRecord): number => (world.treasury === null ? 0 : Math.round(((serviceCard(record.cardId)?.cost ?? 0) * CLASSES.priceShare) / 10) * 10);

/** Bigger classes cost a little once; going back to small ones is free. */
export function classesCommand(world: TerrainWorld, record: ServiceRecord): Command | null {
  if (!isSchool(record)) return null;
  const old = record.bigClasses === true;
  const set = (big: boolean) => {
    if (big) record.bigClasses = true;
    else delete record.bigClasses;
    world.touchServices();
  };
  return ideaCommand(world, 'cmd.classes', old ? 0 : classesPrice(world, record), () => set(!old), () => set(old));
}

/** Schools with (nearly) no place left while children of that age wait for one. */
export function fullSchools(world: TerrainWorld): ServiceRecord[] {
  const schools = world.services.filter((record) => record.daysLeft <= 0 && !record.switchedOff && !record.bigClasses && isSchool(record));
  if (schools.length === 0 || world.meta.mode === 'sandbox') return [];
  const report = cityCoverage(world);
  const full = schools.filter((record) => (report.byBuilding[record.id]?.load ?? 0) >= CLASSES.warnFrom);
  if (full.length === 0) return [];
  const { byLevel } = educationReport(world);
  return full.filter((record) => {
    const level = byLevel[levelOfCard(record.cardId)];
    return level && level.pupils > level.served;
  });
}

// --- Rubbish: a full landfill becomes a park ----------------------------------------------------------------

const PARK = data.landfillPark;
export const landfillFull = (record: UtilityRecord): boolean => {
  const storage = utilityCard(record.cardId)?.storage ?? 0;
  return storage > 0 && record.stored >= storage * PARK.fullFrom;
};
export const landfillParkPrice = (world: TerrainWorld): number => (world.treasury === null ? 0 : Math.round(serviceCard(PARK.card)!.cost * PARK.priceShare));

export function landfillParkCommand(world: TerrainWorld, record: UtilityRecord, day: number): Command | null {
  const card = serviceCard(PARK.card)!;
  if (!landfillFull(record) || record.x1 - record.x0 + 1 !== card.w || record.z1 - record.z0 + 1 !== card.d) return null;
  const price = landfillParkPrice(world);
  const id = `s${world.nextServiceId}`;
  world.nextServiceId += 1;
  const park: ServiceRecord = {
    id, cardId: card.id, serviceId: card.serviceId, x0: record.x0, z0: record.z0, x1: record.x1, z1: record.z1,
    daysLeft: SERVICE_RULES.constructionDays, builtDay: day, paid: price, switchedOff: false, equipLevel: 0,
  };
  const label = (key: string, owner: string) => {
    for (const cell of record.cells) {
      world.removeBuildingCell(cell.x, cell.z);
      world.addBuildingCell(cell.x, cell.z, key, owner);
    }
    world.markCellsDirty(record.cells);
    world.touchUtilities();
    world.touchServices();
  };
  return ideaCommand(world, 'cmd.landfillPark', price, () => {
    world.utilities = world.utilities.filter((item) => item.id !== record.id);
    world.services = [...world.services, park];
    label(card.nameKey, id);
    markUrgent(world, id);
  }, () => {
    world.services = world.services.filter((item) => item.id !== id);
    world.utilities = [...world.utilities, record];
    label(record.nameKey, record.id);
  }, () => world.services.some((item) => item.id === id));
}
