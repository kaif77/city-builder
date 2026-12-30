import { describe, expect, it } from 'vitest';
import { ROUNDABOUT_SIZES } from './junctions';
import { ROAD_TYPES, roadUnlocked } from './roads';
import { POLICIES, policyUnlocked, type PolicyDef } from './policies';
import {
  GATES,
  PROGRESSION,
  STAGES,
  advanceProgression,
  gateOf,
  isLocked,
  isUnlocked,
  nextStage,
  progressionOf,
  seedProgression,
  stageFor,
  stageIndex,
  stageProgress,
  stageReport,
  stageThreshold,
  unlockedNames,
} from './progression';
import { TERRAIN_TOOLS, toolUnlocked } from './terrainTools';
import { flatWorld } from '../test/worlds';

/** A world that already holds `population` people, with its progression block seeded from zero. */
function cityWith(population: number, mode: 'classic' | 'tough' | 'sandbox' = 'classic') {
  const world = flatWorld({ mode });
  world.population = population;
  world.progression = seedProgression(0, mode);
  return world;
}

describe('stages (§2)', () => {
  it('has the seven approved stages in order', () => {
    expect(STAGES.map((stage) => stage.id)).toEqual([
      'hamlet',
      'village',
      'town',
      'city',
      'bigCity',
      'metropolis',
      'megacity',
    ]);
    expect(STAGES.map((stage) => stage.population)).toEqual([0, 100, 1000, 4000, 10000, 25000, 60000]);
  });

  it('names every stage from the locale data, never a hard-coded label', () => {
    for (const stage of STAGES) {
      expect(stage.nameKey).toMatch(/^stage\./);
      expect(stage.examplesKey).toBe(`stageExample.${stage.id}`);
    }
  });

  it('reaches each stage exactly at its own threshold', () => {
    expect(stageFor(0, 'classic').id).toBe('hamlet');
    expect(stageFor(99, 'classic').id).toBe('hamlet');
    expect(stageFor(100, 'classic').id).toBe('village');
    expect(stageFor(999, 'classic').id).toBe('village');
    expect(stageFor(1000, 'classic').id).toBe('town');
    expect(stageFor(4000, 'classic').id).toBe('city');
    expect(stageFor(10000, 'classic').id).toBe('bigCity');
    expect(stageFor(25000, 'classic').id).toBe('metropolis');
    expect(stageFor(60000, 'classic').id).toBe('megacity');
    expect(stageFor(500000, 'classic').id).toBe('megacity');
  });

  it('multiplies every threshold once by 1.25 in Tough (§9)', () => {
    expect(stageThreshold(STAGES[1], 'tough')).toBe(125);
    expect(stageThreshold(STAGES[2], 'tough')).toBe(1250);
    expect(stageFor(124, 'tough').id).toBe('hamlet');
    expect(stageFor(125, 'tough').id).toBe('village');
    // Classic is never scaled, and Sandbox uses the classic ladder.
    expect(stageThreshold(STAGES[1], 'classic')).toBe(100);
    expect(stageThreshold(STAGES[1], 'sandbox')).toBe(100);
    expect(PROGRESSION.toughMultiplier).toBe(1.25);
  });

  it('walks the ladder one step at a time and stops at the top', () => {
    expect(nextStage('hamlet')?.id).toBe('village');
    expect(nextStage('megacity')).toBeNull();
    expect(stageIndex('town')).toBe(2);
    expect(stageIndex('not-a-stage')).toBe(0);
  });

  it('reads progress towards the next stage from 0 to 1', () => {
    expect(stageProgress(0, 'classic')).toBe(0);
    expect(stageProgress(50, 'classic')).toBeCloseTo(0.5, 6);
    expect(stageProgress(100, 'classic')).toBe(0);
    expect(stageProgress(550, 'classic')).toBeCloseTo(0.5, 6);
    expect(stageProgress(60000, 'classic')).toBe(1);
    expect(stageProgress(90000, 'classic')).toBe(1);
  });

  it('stays full between reaching a stage and moving up at midnight', () => {
    const world = cityWith(1014);
    world.progression = { stage: 'village', unlocked: [], rewards: [] };
    const report = stageReport(world);
    expect([report.stage.id, report.next?.id, report.progress]).toEqual(['village', 'town', 1]);
  });
});

describe('the unlock list (§3, §4)', () => {
  it('is read from the data files, so a new gated card is never missed', () => {
    const keys = GATES.map((gate) => gate.key);
    expect(keys).toContain('card:policeStation');
    expect(keys).toContain('placed:townhouse');
    expect(keys).toContain('road:highway');
    expect(keys).toContain('terrain:hill');
    expect(keys).toContain('terrain:mountain');
    expect(new Set(keys).size).toBe(keys.length);
    for (const gate of GATES) expect(gate.unlockResidents).toBeGreaterThanOrEqual(0);
    expect(gateOf('road:highway')?.unlockResidents).toBeGreaterThan(0);
  });

  it('seeds a new city with everything its population can already build', () => {
    const small = seedProgression(0, 'classic');
    expect(small.stage).toBe('hamlet');
    expect(small.rewards).toEqual([]);
    expect(small.unlocked.every((key) => gateOf(key) !== undefined)).toBe(true);
    for (const key of small.unlocked) {
      expect(gateOf(key)?.unlockResidents).toBe(0);
    }
  });

  it('records a gate once and never twice', () => {
    const world = cityWith(0);
    const gate = GATES.find((item) => item.unlockResidents === 1000)!;
    world.population = gate.unlockResidents;
    const first = advanceProgression(world);
    expect(first.unlocked.map((item) => item.key)).toContain(gate.key);
    const second = advanceProgression(world);
    expect(second.unlocked).toEqual([]);
    expect(progressionOf(world).unlocked.filter((key) => key === gate.key)).toHaveLength(1);
  });

  it('never takes an unlock back when the city shrinks (§4)', () => {
    const world = cityWith(0);
    const gate = GATES.find((item) => item.unlockResidents === 1000)!;
    world.population = gate.unlockResidents;
    advanceProgression(world);
    world.population = 0;
    advanceProgression(world);
    expect(progressionOf(world).unlocked).toContain(gate.key);
    expect(isUnlocked(world, gate.key, gate.unlockResidents)).toBe(true);
    // The stage itself is a milestone too: it does not fall back.
    expect(progressionOf(world).stage).toBe('town');
  });

  it('unlocks by the item’s own gate before the list has caught up', () => {
    const world = cityWith(0);
    const gate = GATES.find((item) => item.unlockResidents > 0)!;
    expect(isUnlocked(world, gate.key, gate.unlockResidents)).toBe(false);
    world.population = gate.unlockResidents;
    expect(isUnlocked(world, gate.key, gate.unlockResidents)).toBe(true);
  });

  it('answers the same question for a panel with only numbers (`isLocked`)', () => {
    expect(isLocked(undefined, 'road:highway', 5000, 0, false)).toBe(true);
    expect(isLocked(['road:highway'], 'road:highway', 5000, 0, false)).toBe(false);
    expect(isLocked(undefined, 'road:highway', 5000, 5000, false)).toBe(false);
    expect(isLocked(undefined, 'road:highway', 5000, 0, true)).toBe(false);
  });

  it('feeds the panels from the same list: roads, terrain, roundabouts and policies', () => {
    const highway = ROAD_TYPES.find((type) => type.id === 'highway')!;
    expect(roadUnlocked(highway, 'classic', 0)).toBe(false);
    expect(roadUnlocked(highway, 'classic', 0, [`road:${highway.id}`])).toBe(true);
    expect(roadUnlocked(highway, 'sandbox', 0)).toBe(true);

    const hill = TERRAIN_TOOLS.find((tool) => tool.id === 'hill')!;
    expect(toolUnlocked(hill, 'classic', 0)).toBe(false);
    expect(toolUnlocked(hill, 'classic', 0, ['terrain:hill'])).toBe(true);

    const world = cityWith(0);
    const policy = (POLICIES.policies as PolicyDef[]).find((item) => item.unlockResidents > 0)!;
    expect(policyUnlocked(world, policy)).toBe(false);
    progressionOf(world).unlocked.push(`policy:${policy.id}`);
    expect(policyUnlocked(world, policy)).toBe(true);

    const size = ROUNDABOUT_SIZES[0];
    expect(isUnlocked(world, `roundabout:${size.id}`, size.unlockResidents)).toBe(false);
    progressionOf(world).unlocked.push(`roundabout:${size.id}`);
    expect(isUnlocked(world, `roundabout:${size.id}`, size.unlockResidents)).toBe(true);
  });

  it('leaves Sandbox fully unlocked at zero people', () => {
    const world = cityWith(0, 'sandbox');
    for (const gate of GATES) expect(isUnlocked(world, gate.key, gate.unlockResidents)).toBe(true);
  });

  it('makes the block on first use, so an old save needs no migration', () => {
    const world = flatWorld();
    expect(world.progression).toBeNull();
    expect(progressionOf(world).stage).toBe('hamlet');
    expect(world.progression).not.toBeNull();
  });
});

describe('the daily pass and the celebration (§5, §6, §10)', () => {
  it('reports the stage once, with the stage it came from', () => {
    const world = cityWith(0);
    world.population = 120;
    const events = advanceProgression(world);
    expect(events.stage?.id).toBe('village');
    expect(events.from?.id).toBe('hamlet');
    expect(progressionOf(world).stage).toBe('village');
    const again = advanceProgression(world);
    expect(again.stage).toBeNull();
    expect(again.from).toBeNull();
  });

  it('jumps straight to the right stage if the city grew over several at once', () => {
    const world = cityWith(0);
    world.population = 4200;
    const events = advanceProgression(world);
    expect(events.stage?.id).toBe('city');
    expect(events.from?.id).toBe('hamlet');
  });

  it('never celebrates a stage it has already reached, even after a fall back', () => {
    const world = cityWith(0);
    world.population = 120;
    advanceProgression(world);
    world.population = 10;
    expect(advanceProgression(world).stage).toBeNull();
    world.population = 130;
    expect(advanceProgression(world).stage).toBeNull();
  });

  it('lists the gates that opened today for the celebration card, at most four', () => {
    const world = cityWith(0);
    world.population = 1000;
    const events = advanceProgression(world);
    expect(events.unlocked.length).toBeGreaterThan(4);
    const names = unlockedNames(events.unlocked);
    expect(names).toHaveLength(4);
    expect(names[0]).toBe(events.unlocked[0].nameKey);
    expect(unlockedNames(events.unlocked, 2)).toHaveLength(2);
  });

  it('gives the city card the stage, the next one and the bar position', () => {
    const world = cityWith(550);
    advanceProgression(world);
    const report = stageReport(world);
    expect(report.stage.id).toBe('village');
    expect(report.next?.id).toBe('town');
    expect(report.threshold).toBe(100);
    expect(report.nextThreshold).toBe(1000);
    expect(report.progress).toBeCloseTo(0.5, 6);

    const topWorld = cityWith(60000);
    advanceProgression(topWorld);
    const top = stageReport(topWorld);
    expect(top.next).toBeNull();
    expect(top.nextThreshold).toBeNull();
    expect(top.progress).toBe(1);
  });
});
