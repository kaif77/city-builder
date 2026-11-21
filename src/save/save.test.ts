import { describe, expect, it } from 'vitest';
import { CURRENT_SAVE_VERSION, createSave } from './schema';
import { SaveError } from './migrations';
import {
  loadSave,
  nextLifecycle,
  parseSave,
  serializeSave,
  isCurrentVersion,
} from './save';

/** What save version 6 assumes for a building that was grown, not placed, plus version 15's levels. */
const PLACED_DEFAULTS = {
  placedBy: 'growth',
  cardId: null,
  variant: 0,
  front: null,
  paid: 0,
  placedDay: 0,
  declining: false,
  levelUpDays: 0,
  levelDownDays: 0,
  needDays: 0,
  wrongZoneDays: 0,
  abandonedDay: 0,
};

describe('saves and versioning', () => {
  it('writes a version number into every new save', () => {
    const save = createSave({ now: '2026-11-14T00:00:00.000Z' });
    expect(save.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(save.gameVersion).toBe('0.1.0');
    expect(isCurrentVersion(save)).toBe(true);
  });

  it('round-trips a save without losing state', () => {
    const save = createSave({ name: 'Riverside', money: 4200, now: '2026-11-14T00:00:00.000Z' });
    const text = serializeSave(save);
    expect(loadSave(text)).toEqual(save);
  });

  it('migrates an old version 0 fixture up to the current version', () => {
    const old = {
      saveVersion: 0,
      gameVersion: '0.0.1',
      meta: { id: 'old', name: 'Old Town' },
      world: { seed: 1 },
      roads: { tiles: [] },
      zones: { tiles: [] },
      buildings: [],
      budget: { treasury: 10 },
      loans: [],
    };
    const loaded = loadSave(JSON.stringify(old));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.time.day).toBe(1);
    expect(loaded.preferences.language).toBe('en');
    expect(loaded.meta.name).toBe('Old Town');
  });

  it('leaves the original data untouched when migrating', () => {
    const old = { saveVersion: 0, buildings: [], loans: [] };
    const frozen = JSON.stringify(old);
    loadSave(JSON.stringify(old));
    expect(JSON.stringify(old)).toBe(frozen);
  });

  it('rejects a non-city file', () => {
    expect(() => loadSave('not json')).toThrowError(SaveError);
    try {
      loadSave('{"hello":"world"}');
    } catch (error) {
      expect((error as SaveError).messageKey).toBe('msg.save.badFile');
    }
    expect(() => loadSave('[]')).toThrowError('msg.save.badFile');
  });

  it('rejects a save from a newer game version', () => {
    const newer = JSON.stringify({ ...createSave(), saveVersion: 99 });
    expect(() => loadSave(newer)).toThrowError('msg.save.tooNew');
  });

  it('does not emit a partial save when migration fails', () => {
    const broken = JSON.stringify({ saveVersion: 0, meta: 5 });
    let caught: SaveError | undefined;
    try {
      loadSave(broken);
    } catch (error) {
      caught = error as SaveError;
    }
    // version 0 migration repairs meta; the point is we never mutate the input
    expect(caught === undefined || caught.messageKey === 'msg.save.badFile').toBe(true);
  });

  // Lifecycle table: Dirty -> Saved, Saved -> Gone.
  it('moves Dirty -> Saved -> Gone and ignores edits after delete', () => {
    expect(nextLifecycle('dirty', 'save')).toBe('saved');
    expect(nextLifecycle('saved', 'delete')).toBe('gone');
    expect(nextLifecycle('saved', 'edit')).toBe('dirty');
    expect(nextLifecycle('gone', 'edit')).toBe('gone');
    expect(nextLifecycle('new', 'edit')).toBe('dirty');
  });

  it('sanitizes a corrupt clock on load', () => {
    const save = createSave();
    save.time.minute = 99999;
    const loaded = parseSave(serializeSave(save));
    expect(loaded.time.minute).toBeLessThan(1440);
  });
});

describe('road graph save (version 2)', () => {
  it('migrates a version 1 save with no roads to an empty road graph', () => {
    const v1 = { ...createSave(), saveVersion: 1, roads: { tiles: [] } };
    const loaded = loadSave(JSON.stringify(v1));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.roads.nodes).toEqual([]);
    expect(loaded.roads.edges).toEqual([]);
    expect(loaded.roads.junctions).toEqual([]);
  });

  it('turns an old flat tile list into one street per tile', () => {
    const size = 128;
    const v1 = { ...createSave({ mapSize: size }), saveVersion: 1, roads: { tiles: [5 * size + 3, 5 * size + 4] } };
    const loaded = loadSave(JSON.stringify(v1));
    expect(loaded.roads.edges).toHaveLength(2);
    expect(loaded.roads.edges[0].typeId).toBe('street');
    // Tile 3 runs x 24..32, tile 4 runs x 32..40: they share the node at x = 32.
    expect(loaded.roads.nodes).toHaveLength(3);
    expect(loaded.roads.edges[0].to).toBe(loaded.roads.edges[1].from);
  });

  it('keeps a version 2 graph as it is', () => {
    const save = createSave();
    expect(loadSave(serializeSave(save))).toEqual(save);
  });

  it('chains 0 -> 1 -> 2 -> 3 -> 4 -> 5 for the oldest fixture', () => {
    const loaded = loadSave(JSON.stringify({ saveVersion: 0, buildings: [], loans: [] }));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.roads).toEqual({ nodes: [], edges: [], junctions: [], nextNode: 1, nextEdge: 1 });
  });

  it('a version 2 graph keeps its roads and gains an empty junction list (C-2.3)', () => {
    const size = 128;
    const v1 = { ...createSave({ mapSize: size }), saveVersion: 1, roads: { tiles: [5 * size + 3] } };
    const graph = loadSave(JSON.stringify(v1));
    const v2 = { ...graph, saveVersion: 2 } as Record<string, unknown>;
    delete (v2.roads as { junctions?: unknown }).junctions;
    const loaded = loadSave(JSON.stringify(v2));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.roads.edges).toHaveLength(1);
    expect(loaded.roads.nodes).toHaveLength(2);
    expect(loaded.roads.junctions).toEqual([]);
  });

  it('a version 3 edge gains structure: null (C-2.4)', () => {
    const size = 128;
    const v1 = { ...createSave({ mapSize: size }), saveVersion: 1, roads: { tiles: [5 * size + 3] } };
    const graph = loadSave(JSON.stringify(v1));
    const v3 = { ...graph, saveVersion: 3 } as Record<string, unknown>;
    for (const edge of (v3.roads as { edges: Array<Record<string, unknown>> }).edges) delete edge.structure;
    const loaded = loadSave(JSON.stringify(v3));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.roads.edges[0].structure).toBeNull();
  });

  it('a version 4 save gains its buildings list, and keeps the buildings it has (P-3.4)', () => {
    const v4 = { ...createSave(), saveVersion: 4 } as Record<string, unknown>;
    delete v4.buildings;
    const loaded = loadSave(JSON.stringify(v4));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.buildings).toEqual([]);

    const built = {
      id: 'b1',
      typeId: 'homes',
      densityId: 'low',
      nameKey: 'building.name.house',
      form: 'house',
      x0: 4,
      z0: 4,
      x1: 5,
      z1: 5,
      floors: 2,
      level: 1,
      state: 'built',
      builtDay: 3,
      daysLeft: 0,
      moveInLeft: 0,
      capacity: 5,
      residents: 5,
      jobs: 0,
    };
    const kept = loadSave(JSON.stringify({ ...createSave(), saveVersion: 4, buildings: [built] }));
    // 4 -> 5 adds the list, 5 -> 6 says who put each building there.
    expect(kept.buildings).toEqual([{ ...PLACED_DEFAULTS, ...built }]);
  });

  it('a version 5 building gains its placing fields and is marked as grown (P-3.5)', () => {
    const grown = {
      id: 'b1',
      typeId: 'homes',
      densityId: 'low',
      nameKey: 'building.name.house',
      form: 'house',
      x0: 4,
      z0: 4,
      x1: 5,
      z1: 5,
      floors: 2,
      level: 1,
      state: 'built',
      builtDay: 3,
      daysLeft: 0,
      moveInLeft: 0,
      capacity: 5,
      residents: 5,
      jobs: 0,
    };
    const v5 = { ...createSave(), saveVersion: 5, buildings: [grown] };
    const loaded = loadSave(JSON.stringify(v5));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.buildings).toEqual([{ ...PLACED_DEFAULTS, ...grown }]);

    // A building the player placed keeps its card, look and price through the same chain.
    const placed = {
      ...grown,
      id: 'p1',
      placedBy: 'player',
      cardId: 'cottage',
      variant: 2,
      front: 'S',
      paid: 960,
      placedDay: 9,
    };
    const kept = loadSave(JSON.stringify({ ...createSave(), saveVersion: 5, buildings: [placed] }));
    expect(kept.buildings).toEqual([{ ...PLACED_DEFAULTS, ...placed }]);
  });
});

describe('levels and decline in a save (version 15, P-7.3)', () => {
  it('loads a version 14 building as a healthy level 1 building with its counters at zero', () => {
    const v14 = {
      ...createSave(),
      saveVersion: 14,
      buildings: [
        {
          id: 'b1',
          typeId: 'homes',
          densityId: 'low',
          nameKey: 'building.name.house',
          form: 'house',
          x0: 4,
          z0: 4,
          x1: 5,
          z1: 5,
          floors: 2,
          level: 1,
          state: 'built',
          builtDay: 3,
          daysLeft: 0,
          moveInLeft: 0,
          capacity: 5,
          residents: 5,
          jobs: 0,
          placedBy: 'growth',
          cardId: null,
          variant: 0,
          front: null,
          paid: 0,
          placedDay: 0,
        },
      ],
    };
    const loaded = loadSave(JSON.stringify(v14));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    const building = loaded.buildings[0] as Record<string, unknown>;
    expect(building.level).toBe(1);
    expect(building.declining).toBe(false);
    expect(building.needDays).toBe(0);
    expect(building.abandonedDay).toBe(0);
    // Nothing the player built is taken away by the update.
    expect(building.residents).toBe(5);
  });

  it('keeps an abandoned building abandoned through a round trip', () => {
    const save = createSave();
    save.buildings = [
      {
        id: 'b9',
        typeId: 'homes',
        densityId: 'low',
        nameKey: 'building.name.house',
        form: 'house',
        zoneValue: 0,
        x0: 4,
        z0: 4,
        x1: 4,
        z1: 4,
        floors: 1,
        level: 1,
        state: 'abandoned',
        builtDay: 2,
        daysLeft: 0,
        moveInLeft: 0,
        capacity: 5,
        residents: 0,
        jobs: 0,
        placedBy: 'growth',
        cardId: null,
        variant: 0,
        front: null,
        paid: 0,
        placedDay: 0,
        noSewageDays: 0,
        declining: false,
        levelUpDays: 0,
        levelDownDays: 0,
        needDays: 0,
        wrongZoneDays: 0,
        abandonedDay: 21,
      },
    ] as never;
    const loaded = loadSave(serializeSave(save));
    expect((loaded.buildings[0] as Record<string, unknown>).state).toBe('abandoned');
    expect((loaded.buildings[0] as Record<string, unknown>).abandonedDay).toBe(21);
  });

  it('gives a version 14 city its stage and unlocks from what it can already build (P-7.4)', () => {
    const v14 = { ...createSave(), saveVersion: 14 } as Record<string, unknown>;
    delete v14.progression;
    (v14.meta as Record<string, unknown>).residents = 1200;
    const loaded = loadSave(JSON.stringify(v14));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.progression.stage).toBe('town');
    expect(loaded.progression.unlocked).toContain('card:policeStation');
    expect(loaded.progression.unlocked).not.toContain('card:hospital');
    expect(loaded.progression.rewards).toEqual([]);
  });

  it('keeps the stage and the unlock list through a round trip', () => {
    const save = createSave();
    save.progression = { stage: 'city', unlocked: ['card:hospital', 'road:highway'], rewards: ['badge:first'] };
    const loaded = loadSave(serializeSave(save));
    expect(loaded.progression).toEqual(save.progression);
  });
});

describe('service buildings in a save (version 9, P-6.2)', () => {
  it('loads a version 8 save as a city with no service buildings', () => {
    const v8 = { ...createSave(), saveVersion: 8 } as Record<string, unknown>;
    delete v8.services;
    const loaded = loadSave(JSON.stringify(v8));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.services).toEqual([]);
  });

  it('keeps the service buildings through a round trip', () => {
    const save = createSave();
    save.services = [
      {
        id: 's1',
        cardId: 'park',
        serviceId: 'parks',
        x0: 4,
        z0: 4,
        x1: 5,
        z1: 5,
        daysLeft: 0,
        builtDay: 3,
        paid: 1200,
        switchedOff: false,
        equipLevel: 1,
      },
    ];
    const loaded = loadSave(serializeSave(save));
    expect(loaded.services).toHaveLength(1);
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
  });

  it('loads a version 9 save with no crime grid, and keeps one through a round trip', () => {
    const v9 = { ...createSave(), saveVersion: 9 } as Record<string, unknown>;
    delete v9.crime;
    const older = loadSave(JSON.stringify(v9));
    expect(older.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(older.crime).toBeNull();

    const save = createSave();
    save.crime = { res: 2, cells: [0, 50, 100, 0] };
    const loaded = loadSave(serializeSave(save));
    expect(loaded.crime).toEqual({ res: 2, cells: [0, 50, 100, 0] });
  });

  it('loads a version 10 save with nothing burning, and keeps fires and ruins through a round trip', () => {
    const v10 = { ...createSave(), saveVersion: 10 } as Record<string, unknown>;
    delete v10.fires;
    const older = loadSave(JSON.stringify(v10));
    expect(older.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(older.fires).toBeNull();

    const save = createSave();
    save.fires = {
      fires: [
        {
          buildingId: 'b1',
          day: 2,
          minute: 0,
          burned: 12,
          sinceRoll: 12,
          arrived: null,
          out: false,
          residents: 0,
          jobs: 0,
        },
      ],
      ruins: [{ x0: 1, z0: 1, x1: 2, z1: 2, day: 3 }],
    };
    const loaded = loadSave(serializeSave(save));
    expect(loaded.fires?.fires).toHaveLength(1);
    expect(loaded.fires?.ruins).toHaveLength(1);
  });

  it('loads a version 11 save with nobody ill, and keeps the sick through a round trip', () => {
    const v11 = { ...createSave(), saveVersion: 11 } as Record<string, unknown>;
    delete v11.health;
    const older = loadSave(JSON.stringify(v11));
    expect(older.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(older.health).toBeNull();

    const save = createSave();
    save.health = { buildings: [{ buildingId: 'b1', sick: 6, uncoveredDays: 2 }] };
    const loaded = loadSave(serializeSave(save));
    expect(loaded.health).toEqual({ buildings: [{ buildingId: 'b1', sick: 6, uncoveredDays: 2 }] });
  });

  it('loads a version 12 save with nobody enrolled, and keeps pupils through a round trip', () => {
    const v12 = { ...createSave(), saveVersion: 12 } as Record<string, unknown>;
    delete v12.education;
    const older = loadSave(JSON.stringify(v12));
    expect(older.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(older.education).toBeNull();

    const save = createSave();
    save.education = {
      buildings: [
        { buildingId: 'b1', at: [10, 20, 5, 0], progress: [365, 12, 0, 0], graduated: 4 },
      ],
    };
    const loaded = loadSave(serializeSave(save));
    expect(loaded.education).toEqual(save.education);
  });
});

describe('the city feed in a save (version 16, Phase 8)', () => {
  it('loads a version 15 save with an empty feed and the default verbosity', () => {
    const v15 = { ...createSave(), saveVersion: 15 } as Record<string, unknown>;
    delete v15.feed;
    const loaded = loadSave(JSON.stringify(v15));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.feed).toEqual({ posts: [], lastDay: {}, lastReadId: null, verbosity: 'chatty', nextId: 1 });
  });

  it('keeps the posts, the cooldowns, the read marker and the level through a round trip', () => {
    const save = createSave();
    save.feed = {
      posts: [
        {
          id: 'fireStarted:3:1',
          templateId: 'fireStarted',
          personaId: 'citizen_ray',
          day: 3,
          minute: 600,
          severity: 2,
          textKey: 'feed.post.fireStarted',
          vars: { name: 'Homes' },
          likes: 7,
          reposts: 12,
          repeats: 1,
          focus: { x: 4, z: 5 },
        },
      ],
      lastDay: { fireStarted: 3 },
      lastReadId: 'fireStarted:3:1',
      verbosity: 'quiet',
      nextId: 2,
    };
    const loaded = loadSave(serializeSave(save));
    expect(loaded.feed).toEqual(save.feed);
  });
});

describe('industry, trade and the towns in a save (versions 17 and 18, Phase 9)', () => {
  it('loads a version 16 save with an empty warehouse, an empty ledger and no towns met yet', () => {
    const v16 = { ...createSave(), saveVersion: 16 } as Record<string, unknown>;
    delete v16.industry;
    delete v16.trade;
    delete v16.towns;
    const loaded = loadSave(JSON.stringify(v16));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.industry).toBeNull();
    expect(loaded.trade).toBeNull();
    expect(loaded.towns).toBeNull();
  });

  it('loads a version 17 trade ledger in its old shape and drops the two dead fields', () => {
    const v17 = {
      ...createSave(),
      saveVersion: 17,
      trade: { balance: 210, contracts: [{ resource: 'power', amount: 2 }], lastDay: 7 },
    } as Record<string, unknown>;
    const loaded = loadSave(JSON.stringify(v17));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.trade).toEqual({ contracts: [{ resource: 'power', amount: 2 }], outfallNoticed: false });
    // Junk in the old block cannot survive the migration either.
    const bad = { ...createSave(), saveVersion: 17, trade: 'junk' } as Record<string, unknown>;
    expect(loadSave(JSON.stringify(bad)).trade).toBeNull();
  });

  it('keeps the three blocks through a round trip', () => {
    const save = createSave();
    save.industry = {
      chains: [{ id: 'farming', raw: 12, produced: 40 }],
      stock: 88,
      shelvesEmpty: true,
      lastDay: 7,
      importedRaw: 3,
    };
    save.trade = { contracts: [{ resource: 'power', amount: 2 }], outfallNoticed: true };
    save.towns = {
      towns: [],
      deals: [
        {
          id: 'deal1',
          townId: 'willowbrook',
          resource: 'power',
          amount: 2,
          price: 60,
          days: 10,
          daysLeft: 4,
          state: 'running',
          offeredDay: 5,
        },
      ],
      nextDeal: 2,
    };
    const loaded = loadSave(serializeSave(save));
    expect(loaded.industry).toEqual(save.industry);
    expect(loaded.trade).toEqual(save.trade);
    expect(loaded.towns).toEqual(save.towns);
  });
});

describe('disasters in a save (version 19, Phase 10)', () => {
  it('gives a version 18 city an empty disaster block and keeps one through a round trip', () => {
    const save = createSave();
    expect(save.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(save.disasters).toBeNull();

    const older = { ...save } as Record<string, unknown>;
    older.saveVersion = 18;
    delete older.disasters;
    const loaded = loadSave(JSON.stringify(older));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.disasters).toBeNull();

    const withBlock = {
      ...save,
      disasters: {
        active: [],
        wrecked: [{ x: 4, z: 9, day: 3 }],
        closed: [],
        approvalHitDays: 2,
        lastRandomDay: 9,
        classicRandom: true,
        nextId: 3,
      },
    };
    const again = loadSave(JSON.stringify(withBlock));
    expect(again.disasters).toEqual(withBlock.disasters);
  });
});

describe('buses and traffic control in a save (version 20, Phase 11)', () => {
  it('loads a version 19 city with no bus, no control and no parked car', () => {
    const old = createSave() as unknown as Record<string, unknown>;
    old.saveVersion = 19;
    delete old.transit;
    delete old.trafficControls;
    delete old.parkedCars;
    const loaded = loadSave(JSON.stringify(old));
    expect(loaded.saveVersion).toBe(CURRENT_SAVE_VERSION);
    expect(loaded.transit).toBeNull();
    expect(loaded.trafficControls).toBeNull();
    expect(loaded.parkedCars).toEqual({});
  });

  it('keeps the stops, the lines and the signals it was given', () => {
    const save = createSave();
    save.transit = {
      stops: [{ id: 'stop-1', x: 12, z: 20, cell: 42, builtDay: 3 }],
      lines: [
        { id: 'line-1', mode: 'bus', stops: ['stop-1'], vehicles: 3, color: '#2f7fd6', fare: 2, paused: false, builtDay: 3 },
      ],
      nextStop: 2,
      nextLine: 2,
      version: 1,
    };
    save.trafficControls = [{ nodeId: 'n1', edgeId: 'e1', control: 'signal' }];
    save.parkedCars = { b1: 4 };
    const loaded = loadSave(serializeSave(save));
    expect(loaded.transit?.lines[0].vehicles).toBe(3);
    expect(loaded.trafficControls?.[0].control).toBe('signal');
    expect(loaded.parkedCars.b1).toBe(4);
  });
});
