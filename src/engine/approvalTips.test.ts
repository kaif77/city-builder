import { beforeEach, describe, expect, it } from 'vitest';
import english from '../i18n/locales/en.json';
import { flatWorld } from '../test/worlds';
import type { BuildingRecord } from './buildings';
import { APPROVAL_REASONS, approvalReport, resetApprovalCache } from './approval';
import { approvalTips, gainSize, TIPS, trackTips, type ApprovalTip, type SeenTips } from './approvalTips';
import { setFunding, setTaxRate, FUNDING_SERVICES } from './budget';
import { ensureCrimeGrid } from './crime';
import { unhappiestHome, homeMood } from './homeMood';
import { utilityCard, type UtilityRecord } from './utilities';
import type { TerrainWorld } from './world';

/** "Raise your approval" (owner, 2026-12-28; play-test 130 and part 1 of 131). */

function place(world: TerrainWorld, id: string, typeId: string, x: number, z: number, people = 20): BuildingRecord {
  const record = {
    id, typeId, densityId: 'low', nameKey: `zone.type.${typeId}`, form: 'house', zoneValue: 0, x0: x, z0: z, x1: x, z1: z,
    cells: [{ x, z }], floors: 1, level: 1, state: 'built', builtDay: 1, daysLeft: 0, moveInLeft: 0, capacity: people,
    residents: typeId === 'homes' ? people : 0, jobs: typeId === 'homes' ? 0 : people, placedBy: 'growth', cardId: null, variant: 0,
    front: 'N', paid: 0, placedDay: 1, noSewageDays: 0,
  } as unknown as BuildingRecord;
  world.buildings = [...world.buildings, record];
  if (typeId === 'homes') world.population += people;
  world.touchBuildings();
  return record;
}

function plant(world: TerrainWorld, x: number, z: number, cardId = 'coalPlant'): UtilityRecord {
  const card = utilityCard(cardId)!;
  const record = {
    id: `u${world.utilities.length + 1}`, cardId, categoryId: card.categoryId, nameKey: card.nameKey, x0: x, z0: z, x1: x + card.w - 1, z1: z + card.d - 1,
    cells: [{ x, z }], state: 'running', daysLeft: 0, builtDay: 1, paid: 0, stored: 0,
  } as UtilityRecord;
  world.utilities.push(record);
  world.touchUtilities();
  return record;
}

let world: TerrainWorld;
beforeEach(() => {
  world = flatWorld({ size: 128 });
  resetApprovalCache();
  for (let i = 0; i < 4; i += 1) place(world, `h${i}`, 'homes', 60 + i * 2, 60);
});

const everything = () => {
  const { tips, next } = approvalTips(world, 5);
  return [...tips, ...(next ? [next] : [])];
};
const tipFor = (reason: string): ApprovalTip | undefined => approvalTips(world, 5).tips.find((item) => item.reason === reason);

describe('one tip for each thing that upsets people, from its real cause', () => {
  it('taxes: lowering the rate gives exactly the promised points', () => {
    setTaxRate(world, 'homes', 20);
    const tip = tipFor('taxes')!;
    const before = approvalReport(world).reasons.taxes;
    const step = tip.options.find((item) => item.id === 'taxStep')!;
    setTaxRate(world, 'homes', 20 - TIPS.taxStep);
    expect(approvalReport(world).reasons.taxes - before).toBeCloseTo(step.points, 1);
    setTaxRate(world, 'homes', 5);
    expect(tipFor('taxes')).toBeUndefined();
  });

  it('taxes on shops upset nobody who lives here, so they get no tip', () => {
    setTaxRate(world, 'shops', 30);
    expect(tipFor('taxes')).toBeUndefined();
  });

  it('funding: names the service, and promises what full funding brings back', () => {
    const service = FUNDING_SERVICES.find((item) => item.built && item.zeroPenalty < 0)!;
    setFunding(world, service.id, 0);
    const tip = tipFor('funding')!;
    expect(tip.id).toBe(`funding:${service.id}`);
    const before = approvalReport(world).reasons.funding;
    setFunding(world, service.id, 100);
    expect(approvalReport(world).reasons.funding - before).toBeCloseTo(tip.points, 1);
  });

  it('smoke: names the plant, and removing it gives the promised points', () => {
    const record = plant(world, 40, 60);
    const tip = tipFor('pollution')!;
    expect(tip.id).toBe(`u:${record.id}`);
    expect(tip.place).toMatchObject({ tiles: expect.arrayContaining([{ x: record.x0, z: record.z0 }]) });
    expect(tip.options.map((item) => item.id)).toContain('windInstead');
    const before = approvalReport(world).reasons.pollution;
    world.utilities = [];
    world.touchUtilities();
    expect(approvalReport(world).reasons.pollution - before).toBeCloseTo(tip.points, 0);
  });

  it('smoke from many places at once says that one place is not enough (114)', () => {
    for (let i = 0; i < 8; i += 1) plant(world, 45, 45 + i * 4);
    const tips = approvalTips(world, 5).tips.filter((item) => item.reason === 'pollution');
    expect(tips.map((item) => item.id)).toEqual(['smoke:many']);
    expect(tips[0].size).toBe('large');
  });

  it('sewage and disasters', () => {
    for (const home of world.buildings) home.noSewageDays = 2;
    world.touchBuildings();
    expect(tipFor('sewage')!.options.map((item) => item.id)).toContain('outfall');
    world.disasters = { ...world.disasters!, approvalHitDays: 2 };
    world.touchBuildings();
    expect(tipFor('disaster')?.title.vars).toEqual({ n: 2 });
  });

  it('crime: a police post where no police reach', () => {
    ensureCrimeGrid(world).fill(80);
    world.touchCrime();
    const tip = tipFor('crime')!;
    expect(tip.title.key).toBe('tip.title.crime');
    expect(tip.options.map((item) => item.id)).toContain('policePost');
    expect(tip.place).not.toBeNull();
  });

  it('illness: a sick street in smoke hears about the smoke, one in clean air about a clinic (124)', () => {
    const sick = () => {
      world.health = world.buildings.filter((item) => item.residents > 0).map((item) => ({ buildingId: item.id, sick: 5, uncoveredDays: 1 }));
      world.touchHealth();
    };
    sick();
    // Nobody collects rubbish in this bare test city, so that is its real cause.
    expect(tipFor('health')!.id).toBe('health:garbage');
    expect(tipFor('health')!.options.map((item) => item.id)).toContain('clinic');
    for (let i = 0; i < 4; i += 1) plant(world, 45, 50 + i * 4);
    sick();
    expect(tipFor('health')!.id).toBe('health:smoke');
    expect(tipFor('health')!.options.map((item) => item.id)).toContain('clearSmoke');
  });

  it('deathcare: no cemetery at all is a different tip from one that is full', () => {
    world.deathcare = [{ buildingId: 'h0', waiting: 1, uncoveredDays: 9 }];
    world.touchDeathcare();
    expect(tipFor('deathcare')!.id).toBe('deathcare:none');
  });
});

describe('the list itself', () => {
  it('puts the biggest gain first, and locked options last with the size they open at', () => {
    setTaxRate(world, 'homes', 30);
    plant(world, 40, 60);
    const { tips } = approvalTips(world, 5);
    const points = tips.map((item) => item.points);
    expect(points).toEqual([...points].sort((a, b) => b - a));
    const smoke = tipFor('pollution')!;
    const solar = smoke.options.find((item) => item.id === 'solarInstead')!;
    expect(solar.unlockAt).toBe(1000);
    expect(smoke.options[smoke.options.length - 1].unlockAt).toBe(1000);
  });

  it('suggests one improvement when nothing is wrong', () => {
    const { tips, next } = approvalTips(world, 5);
    expect(tips).toEqual([]);
    expect(next).not.toBeNull();
  });

  it('is empty in a city without people', () => {
    expect(approvalTips(flatWorld({ size: 64 }), 1)).toEqual({ tips: [], next: null });
  });

  it('sorts gains into small, medium and large', () => {
    expect([0.5, 1.9, 2, 4.9, 5].map(gainSize)).toEqual(['small', 'small', 'medium', 'medium', 'large']);
  });

  it('has words for every option: what to do, its good side and its bad side', () => {
    const words = (english as unknown as { tip: Record<'do' | 'good' | 'bad', Record<string, string>> }).tip;
    expect(Object.keys(words.good).sort()).toEqual(Object.keys(words.do).sort());
    expect(Object.keys(words.bad).sort()).toEqual(Object.keys(words.do).sort());
    setTaxRate(world, 'homes', 30);
    plant(world, 40, 60);
    for (const tip of everything()) for (const item of tip.options) expect(words.do[item.id], item.id).toBeTruthy();
  });
});

describe('a finished tip shows what it really gained', () => {
  it('reads the gain off its own line, whatever else changed that day', () => {
    plant(world, 40, 60);
    const seen: SeenTips = new Map();
    const before = approvalReport(world).reasons.pollution;
    expect(trackTips(world, seen, approvalTips(world, 5).tips, 5)).toEqual([]);
    world.utilities = [];
    world.touchUtilities();
    setTaxRate(world, 'homes', 30);
    const done = trackTips(world, seen, approvalTips(world, 6).tips, 6);
    expect(done.map((item) => item.tip.reason)).toEqual(['pollution']);
    expect(done[0].gained).toBeCloseTo(approvalReport(world).reasons.pollution - before, 1);
  });

  it('leaves the list after a few days, and comes back as a new tip when the trouble returns', () => {
    setTaxRate(world, 'homes', 20);
    const seen: SeenTips = new Map();
    const look = (day: number) => trackTips(world, seen, approvalTips(world, day).tips, day);
    look(5);
    setTaxRate(world, 'homes', 5);
    expect(look(5)).toHaveLength(1);
    expect(look(5 + TIPS.keepDays)).toHaveLength(0);
    setTaxRate(world, 'homes', 20);
    expect(look(9)).toHaveLength(0);
    expect(seen.get('taxes')!.doneDay).toBeNull();
  });
});

describe('how one home feels (87)', () => {
  it('lists its own lines and names the smoke, and finds the unhappiest home', () => {
    const record = plant(world, 40, 60);
    const far = place(world, 'far', 'homes', 10, 110);
    const near = unhappiestHome(world)!;
    expect(near.id).not.toBe(far.id);
    const mood = homeMood(world, near)!;
    expect(mood.lines[0]).toMatchObject({ id: 'pollution' });
    expect(mood.smoke?.id).toBe(`u:${record.id}`);
    expect(homeMood(world, far)!.smoke).toBeNull();
    expect(homeMood(world, far)!.happiness).toBeGreaterThan(mood.happiness);
    expect(APPROVAL_REASONS).toContain(mood.lines[0].id);
  });

  it('has nothing to say for a workplace', () => {
    expect(homeMood(world, place(world, 'f', 'industry', 100, 100))).toBeNull();
  });
});
