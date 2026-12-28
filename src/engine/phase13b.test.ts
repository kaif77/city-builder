import { describe, expect, it } from 'vitest';
import {
  DECOR_CARDS,
  DECOR_RULES,
  DECOR_TABS,
  DECOR_TOOL,
  decorCard,
  decorCommand,
  decorLandValueField,
  planDecorPlacement,
} from './decor';
import {
  LANDMARK_CARDS,
  LANDMARK_TOOL,
  landmarkCommand,
  landmarkShopFactor,
  landmarkValueAt,
  planLandmark,
} from './landmarks';
import {
  MANAGER_RULES,
  applySavedManager,
  hireManager,
  managerDay,
  managerReport,
  managerToSave,
  returnManager,
} from './manager';
import {
  SURFACE_COLOURS_PER_MATERIAL,
  SURFACE_MATERIALS,
  SURFACE_TOOL,
  applySavedSurfaces,
  planSurface,
  surfaceAt,
  surfaceCommand,
  surfaceFill,
  surfaceMaterialByNumber,
  surfaceMaterialNumber,
  surfaceRect,
  surfaceStrokeCells,
  surfacesToSave,
} from './surfaces';
import {
  catalogueEntries,
  isCatalogueNew,
  markCatalogueSeen,
  searchCatalogue,
  unseenCatalogueCount,
} from './catalogue';
import { lotReadyToGrow, startBuilding } from './buildings';
import type { ZoneLot } from './lots';
import { previewForTool } from './preview';
import { LABEL_RULES, districtLabels, labelsVisibleAt } from '../render/districtLabels';
import { applyMigrations } from '../save/migrations';
import { CURRENT_SAVE_VERSION, createSave } from '../save/schema';
import { flatWorld } from '../test/worlds';

/** The landmark's own rules; as a big project it is tested in buildersChoices.test.ts. */
const noTeams = () => {
  const world = flatWorld();
  world.builders.on = false;
  return world;
};
const options = { mode: 'classic' as const, money: 100000 };

describe('P-13.4 decor', () => {
  it('has seven tabs and a full starter set, each item on the grid', () => {
    expect(DECOR_TABS).toHaveLength(7);
    expect(DECOR_CARDS.length).toBeGreaterThanOrEqual(28);
    for (const tab of DECOR_TABS) {
      expect(DECOR_CARDS.filter((card) => card.tabId === tab.id).length).toBeGreaterThan(0);
    }
  });

  it('places one prop on one tile, charges it, and undo refunds it', () => {
    const world = flatWorld();
    const before = world.treasury ?? 0;
    const card = DECOR_CARDS[0];
    const plan = planDecorPlacement(world, card.id, { x: 4, z: 4 }, options)!;
    expect(plan.allowed).toBe(true);
    expect(plan.price).toBe(card.price);
    const command = decorCommand(world, plan)!;
    command.do();
    expect(world.decor).toHaveLength(1);
    expect(world.treasury).toBe(before - card.price);
    command.undo();
    expect(world.decor).toHaveLength(0);
    expect(world.treasury).toBe(before);
  });

  it('refuses water, a road and a second prop on the same tile', () => {
    const world = flatWorld({ water: [{ x: 2, z: 2 }] });
    const card = DECOR_CARDS[0];
    expect(planDecorPlacement(world, card.id, { x: 2, z: 2 }, options)!.reasonKey).toBe('msg.place.water');
    world.addRoadCell(6, 6);
    expect(planDecorPlacement(world, card.id, { x: 6, z: 6 }, options)!.reasonKey).toBe('msg.place.blocked');
    const first = planDecorPlacement(world, card.id, { x: 8, z: 8 }, options)!;
    decorCommand(world, first)!.do();
    expect(planDecorPlacement(world, card.id, { x: 8, z: 8 }, options)!.reasonKey).toBe('msg.decor.taken');
  });

  it('gives +0.5 within 32 m and stops at +5 per cell', () => {
    const world = flatWorld();
    const plan = planDecorPlacement(world, DECOR_CARDS[0].id, { x: 10, z: 10 }, options)!;
    decorCommand(world, plan)!.do();
    const field = decorLandValueField(world);
    expect(field[world.cellIndex(12, 12)]).toBeCloseTo(0.5);
    expect(field[world.cellIndex(10, 10)]).toBeCloseTo(0.5);
    // 32 m is four 8 m cells: five cells away is out of reach.
    expect(field[world.cellIndex(15, 10)]).toBe(0);
    for (let z = 8; z <= 12; z += 1) {
      for (let x = 8; x <= 12; x += 1) {
        if (x === 10 && z === 10) continue;
        const item = planDecorPlacement(world, DECOR_CARDS[0].id, { x, z }, options)!;
        decorCommand(world, item)!.do();
      }
    }
    expect(decorLandValueField(world)[world.cellIndex(10, 10)]).toBe(5);
  });
});

describe('P-13.4 surfaces', () => {
  it('has eight materials with three colours each', () => {
    expect(SURFACE_MATERIALS).toHaveLength(8);
    for (const material of SURFACE_MATERIALS) expect(material.colors).toHaveLength(3);
  });

  it('prices a rectangle per tile and undo puts the ground back', () => {
    const world = flatWorld();
    const cells = surfaceRect({ x: 1, z: 1 }, { x: 2, z: 2 });
    const plan = planSurface(world, cells, 'lawn', { mode: 'classic' });
    expect(plan.allowed).toBe(true);
    expect(plan.price).toBe(4 * 10);
    const command = surfaceCommand(world, plan)!;
    command.do();
    expect(surfaceAt(world, 2, 2)).toBe(1);
    command.undo();
    expect(surfaceAt(world, 2, 2)).toBe(0);
  });

  it('fills connected cells of the same material and stops at a road', () => {
    const world = flatWorld({ size: 8 });
    world.addRoadCell(4, 0);
    const start = planSurface(world, [{ x: 0, z: 0 }], 'sand', { mode: 'classic' });
    surfaceCommand(world, start)!.do();
    const cells = surfaceFill(world, { x: 0, z: 0 });
    // The road at (4,0) cuts the row, but the fill walks around it through the other rows.
    expect(cells.length).toBeGreaterThan(0);
    expect(cells.some((cell) => cell.x === 4 && cell.z === 0)).toBe(false);
    // A fill pressed on the road itself comes back as that one cell, so the plan can say why.
    expect(surfaceFill(world, { x: 4, z: 0 })).toEqual([{ x: 4, z: 0 }]);
  });

  it('saves and loads only the painted cells', () => {
    const world = flatWorld();
    const plan = planSurface(world, [{ x: 3, z: 3 }], 'brick', { mode: 'classic' });
    surfaceCommand(world, plan)!.do();
    const saved = surfacesToSave(world);
    const fresh = flatWorld();
    applySavedSurfaces(fresh, saved);
    // One number holds the material and its colour: brick is the third material, first colour.
    expect(surfaceAt(fresh, 3, 3)).toBe(surfaceMaterialNumber('brick'));
    expect(surfaceAt(fresh, 3, 3)).toBe(10);
    expect(surfaceAt(fresh, 3, 4)).toBe(0);
  });
});

describe('P-13.3 landmarks', () => {
  it('has five cards, one of each kind of bonus', () => {
    expect(LANDMARK_CARDS).toHaveLength(5);
    expect(LANDMARK_CARDS.some((card) => card.approval)).toBe(true);
    expect(LANDMARK_CARDS.some((card) => card.landValue)).toBe(true);
    expect(LANDMARK_CARDS.some((card) => card.shopIncomePercent)).toBe(true);
  });

  it('is refused below its population gate and builds once', () => {
    const world = noTeams();
    const locked = planLandmark(world, 'monument', { x: 4, z: 4 }, { ...options, residents: 5999 })!;
    expect(locked.reasonKey).toBe('msg.lock.population');
    const plan = planLandmark(world, 'monument', { x: 4, z: 4 }, { ...options, residents: 6000 })!;
    expect(plan.allowed).toBe(true);
    landmarkCommand(world, plan, 1)!.do();
    expect(world.landmarks).toHaveLength(1);
    const second = planLandmark(world, 'monument', { x: 10, z: 10 }, { ...options, residents: 6000 })!;
    expect(second.reasonKey).toBe('msg.landmarks.onlyOne');
  });

  it('displaces a prop under it, refunds it, and undo puts it back', () => {
    const world = noTeams();
    const prop = planDecorPlacement(world, DECOR_CARDS[0].id, { x: 5, z: 5 }, options)!;
    decorCommand(world, prop)!.do();
    const afterProp = world.treasury ?? 0;
    const plan = planLandmark(world, 'courthouse', { x: 4, z: 4 }, { ...options, residents: 8000 })!;
    expect(plan.allowed).toBe(true);
    const command = landmarkCommand(world, plan, 1)!;
    command.do();
    expect(world.decor).toHaveLength(0);
    expect(world.treasury).toBeCloseTo(afterProp - 10000 + DECOR_CARDS[0].price, 5);
    // The undo record reports what was paid after the prop's refund, not the card's full price.
    expect(command.moneyDelta).toBeCloseTo(-(10000 - DECOR_CARDS[0].price), 5);
    command.undo();
    expect(world.decor).toHaveLength(1);
    expect(world.treasury).toBeCloseTo(afterProp, 5);
  });

  it('gives its approval, shop income and land value', () => {
    const world = noTeams();
    const depot = planLandmark(world, 'depot', { x: 4, z: 4 }, { ...options, residents: 12000 })!;
    landmarkCommand(world, depot, 1)!.do();
    expect(landmarkShopFactor(world)).toBeCloseTo(1.1);
    const court = planLandmark(world, 'courthouse', { x: 20, z: 20 }, { ...options, residents: 12000 })!;
    landmarkCommand(world, court, 1)!.do();
    expect(landmarkValueAt(world, 21, 21)).toBe(6);
    expect(landmarkValueAt(world, 22, 22)).toBe(6);
  });
});

describe('district manager', () => {
  it('unlocks at 6,000 and serves one district', () => {
    const world = flatWorld();
    world.population = MANAGER_RULES.unlockResidents - 1;
    expect(hireManager(world, 1, 1).reasonKey).toBe('msg.lock.population');
    world.population = MANAGER_RULES.unlockResidents;
    world.districts.push({
      id: 1,
      name: 'Old Town',
      color: '#c8423a',
      styleId: world.styleId,
      taxOverrides: {},
      heritage: false,
      revokedOn: -1,
    });
    expect(hireManager(world, 1, 10).ok).toBe(true);
    expect(managerReport(world, 10).hired).toBe(true);
    expect(returnManager(world).ok).toBe(true);
    expect(world.manager).toBeNull();
  });

  it('charges 2 %, never less than 200, every 30 days', () => {
    const world = flatWorld();
    world.population = 6000;
    world.districts.push({
      id: 1,
      name: 'Old Town',
      color: '#c8423a',
      styleId: world.styleId,
      taxOverrides: {},
      heritage: false,
      revokedOn: -1,
    });
    hireManager(world, 1, 0);
    const before = world.treasury ?? 0;
    const early = managerDay(world, 10, { districtTax: 5000, powerShort: 0, waterShort: 0 });
    expect(early.fee).toBe(0);
    expect(world.treasury).toBe(before);
    const due = managerDay(world, 30, { districtTax: 5000, powerShort: 0, waterShort: 0 });
    expect(due.fee).toBe(200);
    expect(world.treasury).toBe(before - 200);
    managerDay(world, 31, { districtTax: 0, powerShort: 10, waterShort: 5 });
    expect(world.treasury).toBe(before - 200 - (10 * MANAGER_RULES.powerPrice + 5 * MANAGER_RULES.waterPrice));
  });

  it('round-trips through its save block', () => {
    const world = flatWorld();
    world.population = 6000;
    world.districts.push({
      id: 2,
      name: 'Harbour',
      color: '#2f6fb5',
      styleId: world.styleId,
      taxOverrides: {},
      heritage: false,
      revokedOn: -1,
    });
    hireManager(world, 2, 4);
    const saved = managerToSave(world);
    const fresh = flatWorld();
    fresh.population = 6000;
    fresh.districts = world.districts;
    applySavedManager(fresh, saved);
    expect(fresh.manager?.districtId).toBe(2);
    expect(fresh.manager?.hiredDay).toBe(4);
  });
});

describe('catalogue search and the New badge', () => {
  it('indexes every card kind', () => {
    const kinds = new Set(catalogueEntries().map((entry) => entry.kind));
    expect([...kinds].sort()).toEqual(['decor', 'landmark', 'placed', 'service', 'surface']);
  });

  it('searches in the player language and marks a new card seen', () => {
    const world = flatWorld();
    // Owner answer 3a: the badge covers every card this phase added — landmarks, yard pieces and surfaces.
    const fresh = LANDMARK_CARDS.length + DECOR_CARDS.length + SURFACE_MATERIALS.length;
    expect(unseenCatalogueCount(world)).toBe(fresh);
    const found = searchCatalogue('monument', (key) => key);
    expect(found).toHaveLength(1);
    expect(found[0].id).toBe('landmark:monument');
    markCatalogueSeen(world, 'landmark:monument');
    expect(isCatalogueNew(world, found[0])).toBe(false);
    expect(unseenCatalogueCount(world)).toBe(fresh - 1);
  });
});

describe('save version 23', () => {
  it('creates the five new blocks and migrates a version 22 city', () => {
    const save = createSave();
    expect(save.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(save.decor).toBeNull();
    expect(save.surfaces).toBeNull();
    expect(save.landmarks).toBeNull();
    expect(save.manager).toBeNull();
    expect(save.catalogueSeen).toEqual([]);
    const old = { ...createSave(), saveVersion: 22, decor: undefined, surfaces: undefined } as Record<string, unknown>;
    const migrated = applyMigrations(old);
    expect(migrated.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(migrated.decor).toBeNull();
    expect(migrated.catalogueSeen).toEqual([]);
  });
});

/** A lot a test can hand to the growth rules: only the fields those rules read are real. */
function fakeLot(overrides: Partial<ZoneLot> = {}): ZoneLot {
  const cells = [{ x: 5, z: 5 }];
  return {
    id: 'lot-5,5-5,5',
    x0: 5,
    z0: 5,
    x1: 5,
    z1: 5,
    cells,
    value: 0,
    typeId: 'homes',
    densityId: 'high',
    frontage: { edge: 'S' },
    state: 'waiting',
    ...overrides,
  } as ZoneLot;
}

describe('P-13.4 the district policies reach the growth rules', () => {
  it('refuses high-density growth inside a district with a high-rise ban', () => {
    const world = flatWorld();
    const demand = { homes: 1, shops: 0, offices: 0, industry: 0 };
    const lot = fakeLot();
    world.districtCells[world.cellIndex(5, 5)] = 1;
    expect(lotReadyToGrow(world, lot, demand)).toBe(true);
    world.economy.policies.districts['1'] = ['highRiseBan'];
    expect(lotReadyToGrow(world, lot, demand)).toBe(false);
    // A low-density lot in the same district still grows: the ban is about towers, not the street.
    expect(lotReadyToGrow(world, fakeLot({ densityId: 'low' }), demand)).toBe(true);
    // Outside the district the ban does not reach.
    world.districtCells[world.cellIndex(5, 5)] = 0;
    expect(lotReadyToGrow(world, lot, demand)).toBe(true);
  });
});

describe('P-13.4 decor lifecycle and limit', () => {
  it('is displaced with a refund when a building grows over it', () => {
    const world = flatWorld();
    const card = DECOR_CARDS[0];
    const plan = planDecorPlacement(world, card.id, { x: 5, z: 5 }, options)!;
    decorCommand(world, plan)!.do();
    const before = world.treasury ?? 0;
    expect(world.decor).toHaveLength(1);
    const building = startBuilding(world, fakeLot({ densityId: 'low', value: 0 }));
    expect(building).not.toBeNull();
    expect(world.decor).toHaveLength(0);
    expect(world.treasury).toBe(before + card.price);
  });

  it('refuses a new piece once the city holds the limit', () => {
    const world = flatWorld();
    const cards = DECOR_CARDS[0];
    const original = DECOR_RULES.maxItems;
    DECOR_RULES.maxItems = 1;
    try {
      decorCommand(world, planDecorPlacement(world, cards.id, { x: 4, z: 4 }, options)!)!.do();
      const second = planDecorPlacement(world, cards.id, { x: 6, z: 6 }, options)!;
      expect(second.allowed).toBe(false);
      expect(second.reasonKey).toBe('msg.decor.limit');
    } finally {
      DECOR_RULES.maxItems = original;
    }
    expect(decorCard(cards.id)).toBeTruthy();
  });
});

describe('P-13.4 surface materials and their colours', () => {
  it('keeps the material and the colour in one saved number', () => {
    expect(surfaceMaterialNumber('lawn', 0)).toBe(1);
    expect(surfaceMaterialNumber('lawn', 2)).toBe(3);
    expect(surfaceMaterialNumber('sand', 0)).toBe(4);
    const found = surfaceMaterialByNumber(surfaceMaterialNumber('brick', 1))!;
    expect(found.material.id).toBe('brick');
    expect(found.colourIndex).toBe(1);
    expect(SURFACE_COLOURS_PER_MATERIAL).toBe(3);
  });

  it('round-trips a coloured cell through the save block', () => {
    const world = flatWorld({ size: 16 });
    const plan = planSurface(world, [{ x: 3, z: 3 }], 'brick', { mode: 'classic', colour: 2 });
    expect(plan.allowed).toBe(true);
    surfaceCommand(world, plan)!.do();
    expect(surfaceAt(world, 3, 3)).toBe(surfaceMaterialNumber('brick', 2));
    const saved = surfacesToSave(world);
    const other = flatWorld({ size: 16 });
    applySavedSurfaces(other, saved);
    expect(surfaceAt(other, 3, 3)).toBe(surfaceMaterialNumber('brick', 2));
    expect(surfaceMaterialByNumber(surfaceAt(other, 3, 3))?.colourIndex).toBe(2);
  });

  it('says a road keeps its own surface, and names the building case', () => {
    const world = flatWorld();
    world.roadCells.add(world.cellIndex(6, 6));
    const road = planSurface(world, [{ x: 6, z: 6 }], 'lawn', { mode: 'classic' });
    expect(road.allowed).toBe(false);
    expect(road.reasonKey).toBe('msg.surface.onRoad');
  });

  it('builds the three approved strokes: brush trail, rectangle and fill', () => {
    const world = flatWorld();
    const trail = surfaceStrokeCells(
      world,
      'brush',
      { x: 2, z: 2 },
      { x: 3, z: 2 },
      [{ x: 2, z: 2 }, { x: 3, z: 2 }],
    );
    expect(trail).toHaveLength(2);
    const rect = surfaceStrokeCells(world, 'rect', { x: 2, z: 2 }, { x: 4, z: 3 }, []);
    expect(rect).toHaveLength(6);
    surfaceCommand(world, planSurface(world, rect, 'lawn', { mode: 'classic' }))!.do();
    const fill = surfaceStrokeCells(world, 'fill', { x: 2, z: 2 }, { x: 2, z: 2 }, []);
    expect(fill).toHaveLength(6);
  });

  it('names the reason a fill cannot start on a road', () => {
    const world = flatWorld();
    world.roadCells.add(world.cellIndex(6, 6));
    const cells = surfaceStrokeCells(world, 'fill', { x: 6, z: 6 }, { x: 6, z: 6 }, []);
    const plan = planSurface(world, cells, 'lawn', { mode: 'classic' });
    expect(plan.allowed).toBe(false);
    expect(plan.reasonKey).toBe('msg.surface.onRoad');
  });
});

describe('P-13.4 the hover preview covers the three new tools', () => {
  it('shows a green tile for a yard piece and a red one on water', () => {
    const world = flatWorld({ size: 16, water: [{ x: 0, z: 0 }] });
    const green = previewForTool(DECOR_TOOL, { x: 4, z: 4 }, world, {
      decorCardId: DECOR_CARDS[0].id,
      money: world.treasury,
      mode: 'classic',
      residents: 0,
    });
    expect(green.allowed).toBe(true);
    expect(green.tiles).toEqual([{ x: 4, z: 4 }]);
    expect(green.decor?.cardId).toBe(DECOR_CARDS[0].id);
    const red = previewForTool(DECOR_TOOL, { x: 0, z: 0 }, world, {
      decorCardId: DECOR_CARDS[0].id,
      money: world.treasury,
      mode: 'classic',
      residents: 0,
    });
    expect(red.allowed).toBe(false);
  });

  it('shows a landmark footprint and its population gate', () => {
    const world = noTeams();
    const card = LANDMARK_CARDS[0];
    const locked = previewForTool(LANDMARK_TOOL, { x: 4, z: 4 }, world, {
      landmarkCardId: card.id,
      money: 100000,
      mode: 'classic',
      residents: 0,
    });
    expect(locked.allowed).toBe(false);
    expect(locked.reasonKey).toBe('msg.lock.population');
    const open = previewForTool(LANDMARK_TOOL, { x: 4, z: 4 }, world, {
      landmarkCardId: card.id,
      money: 100000,
      mode: 'classic',
      residents: card.unlockResidents,
    });
    expect(open.allowed).toBe(true);
    expect(open.tiles).toHaveLength(card.w * card.d);
  });

  it('shows the surface cells and refuses a road', () => {
    const world = flatWorld();
    const paint = previewForTool(SURFACE_TOOL, { x: 5, z: 5 }, world, {
      surfaceMaterialId: 'lawn',
      surfaceTool: 'rect',
      surfaceStart: { x: 3, z: 3 },
      money: world.treasury,
      mode: 'classic',
      residents: 0,
    });
    expect(paint.allowed).toBe(true);
    expect(paint.tiles).toHaveLength(9);
    expect(paint.surface?.cells).toBe(9);
    world.roadCells.add(world.cellIndex(7, 7));
    const road = previewForTool(SURFACE_TOOL, { x: 7, z: 7 }, world, {
      surfaceMaterialId: 'lawn',
      surfaceTool: 'brush',
      money: world.treasury,
      mode: 'classic',
      residents: 0,
    });
    expect(road.allowed).toBe(false);
    expect(road.reasonKey).toBe('msg.surface.onRoad');
  });
});

describe('P-13.4 district name labels', () => {
  it('stands one label over the middle of each district and hides them close in', () => {
    const world = flatWorld({ size: 16 });
    world.districts = [
      {
        id: 1,
        name: 'Old Town',
        color: '#c8423a',
        styleId: 'american-hometown',
        taxOverrides: {},
        heritage: false,
        revokedOn: -1,
      },
    ];
    world.districtCells[world.cellIndex(4, 4)] = 1;
    world.districtCells[world.cellIndex(6, 4)] = 1;
    const labels = districtLabels(world);
    expect(labels).toHaveLength(1);
    expect(labels[0].name).toBe('Old Town');
    expect(labels[0].x).toBeCloseTo(5.5, 5);
    expect(labelsVisibleAt(LABEL_RULES.maxZoomMeters)).toBe(true);
    expect(labelsVisibleAt(LABEL_RULES.maxZoomMeters - 1)).toBe(false);
  });
});
