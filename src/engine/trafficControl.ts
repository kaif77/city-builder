/**
 * Traffic control on junctions (Phase 11, P-11.3 — `traffic.md` §2, `junctions.md` §5).
 *
 * What a control does to the simulation: it changes how many vehicles an hour the junction's cell can
 * take. A green-light signal lets crossing arms share the junction in turn, so it **raises** the cell's
 * throughput; a stop sign or a give-way sign makes every car wait, so it lowers it; a no-left-turn ban
 * removes one turning movement, so it lowers it a little. Buses and cars then queue at the junction cell
 * in the visual pass. Keeping the effect on capacity (instead of a separate timetable) means the traffic
 * model needs no second clock and the layer shows the difference immediately.
 */
import { CELL_METERS, type ModeId, type TerrainWorld } from './world';
import type { Command } from './commands';
import { TRAFFIC_RULES } from './roadWalk';

export type ControlType = 'signal' | 'stop' | 'giveWay' | 'noLeftTurn';

/** The tool that opens a junction's control card (P-11.3). */
export const TRAFFIC_CONTROL_TOOL = 'trafficControl';

export const CONTROL_TYPES: readonly ControlType[] = ['signal', 'stop', 'giveWay', 'noLeftTurn'];

/** One arm of one junction, and what stands there. Saved with the city (save version 20). */
export interface TrafficControl {
  nodeId: string;
  edgeId: string;
  control: ControlType;
}

const RULES = TRAFFIC_RULES.controls;

/** What one control costs (`junctions.md` §19: signal 800, every sign 50). */
export function controlCost(control: ControlType): number {
  const costs = RULES.costs as Record<string, number>;
  return costs[control] ?? 0;
}

/** The residents a control needs (`junctions.md` §19: signals and no-left-turns at 1,000). */
export function controlUnlock(control: ControlType): number {
  const unlocks = RULES.unlocks as Record<string, number>;
  return unlocks[control] ?? 0;
}

/** The price today: nothing in Sandbox, where the treasury is null. */
export function controlPrice(world: TerrainWorld, control: ControlType): number {
  if (world.treasury === null) return 0;
  return controlCost(control);
}

export function isControlType(value: string | null | undefined): value is ControlType {
  return !!value && (CONTROL_TYPES as readonly string[]).includes(value);
}

export function controlsOf(world: TerrainWorld): TrafficControl[] {
  if (!world.trafficControls) world.trafficControls = [];
  return world.trafficControls;
}

export function controlsAt(world: TerrainWorld, nodeId: string): TrafficControl[] {
  return controlsOf(world).filter((row) => row.nodeId === nodeId);
}

/** The graph arms meeting at a junction. */
export function armsOf(world: TerrainWorld, nodeId: string) {
  return world.roads.edgesAtNode(nodeId);
}

/** The map cell a junction node sits on. */
export function nodeCell(world: TerrainWorld, nodeId: string): number | null {
  const node = world.roads.nodes.get(nodeId);
  if (!node) return null;
  const x = Math.floor(node.x / CELL_METERS);
  const z = Math.floor(node.z / CELL_METERS);
  if (!world.inBounds(x, z)) return null;
  return world.cellIndex(x, z);
}

/** The junction node on a map cell, if any. */
export function junctionAtCell(world: TerrainWorld, index: number): string | null {
  const wanted = index;
  for (const nodeId of world.roads.nodes.keys()) {
    if (nodeCell(world, nodeId) === wanted) return nodeId;
  }
  return null;
}

export interface ControlPlan {
  allowed: boolean;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
  control: ControlType;
  nodeId: string;
  edgeId: string;
  /** What it costs here (0 in Sandbox or when the arm already carries one). */
  cost: number;
}

export interface ControlOptions {
  money?: number | null;
  mode?: ModeId;
  residents?: number;
}

/**
 * May this control stand on this arm? The refusals are the junctions spec's rows plus the Phase 2
 * REVIEW line (a junction may not sit on a bridge span — 8a, owner 2026-11-19).
 */
export function planControl(
  world: TerrainWorld,
  nodeId: string,
  edgeId: string,
  control: ControlType,
  options: ControlOptions = {},
): ControlPlan {
  const mode = options.mode ?? world.meta.mode;
  const residents = options.residents ?? world.population;
  const money = options.money === undefined ? world.treasury : options.money;
  const cost = mode === 'sandbox' || money === null ? 0 : controlCost(control);
  const plan: ControlPlan = { allowed: false, control, nodeId, edgeId, cost };
  const arms = armsOf(world, nodeId);
  if (arms.length === 0) return { ...plan, reasonKey: 'msg.control.needsJunction' };
  if (!arms.some((arm) => arm.id === edgeId)) return { ...plan, reasonKey: 'msg.control.needsJunction' };
  if (arms.some((arm) => arm.structure === 'bridge' || arm.structure === 'viaduct')) {
    return { ...plan, reasonKey: 'msg.control.onBridge' };
  }
  if (control === 'signal' && arms.length < RULES.signalMinArms) {
    return { ...plan, reasonKey: 'msg.control.needsArms' };
  }
  if (control === 'stop' && arms.length < RULES.stopMinArms) {
    return { ...plan, reasonKey: 'msg.control.needsArms' };
  }
  if (control === 'noLeftTurn' && arms.length < RULES.noLeftTurnMinArms) {
    return { ...plan, reasonKey: 'msg.control.needsArms' };
  }
  if (controlsAt(world, nodeId).some((row) => row.edgeId === edgeId && row.control === control)) {
    return { ...plan, reasonKey: 'msg.control.already' };
  }
  // A junction carries one control per arm: a signal and a stop sign on the same arm fight each other.
  const taken = controlsAt(world, nodeId).find((row) => row.edgeId === edgeId);
  if (taken) return { ...plan, reasonKey: 'msg.control.taken' };
  if (mode !== 'sandbox' && residents < controlUnlock(control)) {
    return { ...plan, reasonKey: 'msg.lock.population', reasonVars: { n: controlUnlock(control) } };
  }
  if (money !== null && money < cost) return { ...plan, reasonKey: 'msg.place.money' };
  return { ...plan, allowed: true };
}

/** Put a control on an arm. Returns the record it replaced, for an exact undo. */
export function setControl(
  world: TerrainWorld,
  nodeId: string,
  edgeId: string,
  control: ControlType,
): TrafficControl | null {
  const list = controlsOf(world);
  const before = list.find((row) => row.nodeId === nodeId && row.edgeId === edgeId) ?? null;
  if (before) list.splice(list.indexOf(before), 1);
  list.push({ nodeId, edgeId, control });
  widget(world);
  return before;
}

/** Take every control off one arm (the card's Remove button). */
export function clearControl(world: TerrainWorld, nodeId: string, edgeId: string): TrafficControl | null {
  const list = controlsOf(world);
  const before = list.find((row) => row.nodeId === nodeId && row.edgeId === edgeId) ?? null;
  if (before) {
    list.splice(list.indexOf(before), 1);
    widget(world);
  }
  return before;
}

/**
 * Setting or removing a control as **one undo step**, with its price (`junctions.md` §19 and §11).
 * A removal gives the control's own price back; Sandbox moves no money at all.
 */
export function controlCommand(
  world: TerrainWorld,
  nodeId: string,
  edgeId: string,
  next: ControlType | null,
  options: ControlOptions = {},
): Command {
  const before = controlsOf(world).map((row) => ({ ...row }));
  const mode = options.mode ?? world.meta.mode;
  const previous = before.find((row) => row.nodeId === nodeId && row.edgeId === edgeId) ?? null;
  const base = next ? controlCost(next) : previous ? controlCost(previous.control) : 0;
  const price = mode === 'sandbox' || world.treasury === null ? 0 : next ? base : -base;
  // Move the price, never the whole balance: days may pass before an undo.
  const pay = (sign: 1 | -1) => {
    if (world.treasury === null || price === 0) return;
    world.treasury = Math.round((world.treasury - sign * price) * 100) / 100;
  };

  const after = before.filter((row) => !(row.nodeId === nodeId && row.edgeId === edgeId));
  if (next) after.push({ nodeId, edgeId, control: next });

  const apply = () => {
    world.trafficControls = after.map((row) => ({ ...row }));
    pay(1);
    widget(world);
  };
  return {
    labelKey: 'traffic.control.heading',
    moneyDelta: price,
    do: apply,
    undo: () => {
      world.trafficControls = before.map((row) => ({ ...row }));
      pay(-1);
      // A new number, never the one the city had with the control: caches would keep the old picture.
      widget(world);
    },
  };
}

function widget(world: TerrainWorld): void {
  world.trafficControlVersion = (world.trafficControlVersion ?? 0) + 1;
}

/**
 * How much a junction's cell carries compared with an uncontrolled one. Several arms may carry a
 * control, so the factors multiply, and a stack of penalties can never fall below a fifth of the
 * road's capacity (otherwise a stop sign would freeze a street).
 */
export function controlCapacityFactor(world: TerrainWorld, index: number): number {
  const list = controlsOf(world);
  if (list.length === 0) return 1;
  const nodeId = junctionAtCell(world, index);
  if (!nodeId) return 1;
  let factor = 1;
  for (const row of list) {
    if (row.nodeId !== nodeId) continue;
    if (row.control === 'signal') factor *= 1 + RULES.signalBonus;
    else if (row.control === 'stop') factor *= 1 - RULES.stopPenalty;
    else if (row.control === 'giveWay') factor *= 1 - RULES.giveWayPenalty;
    else factor *= 1 - RULES.noLeftTurnPenalty;
  }
  return Math.max(0.2, factor);
}

/** A short count for the Transport panel's Controls tab. */
export function controlTotals(world: TerrainWorld): Record<ControlType, number> {
  const totals: Record<ControlType, number> = { signal: 0, stop: 0, giveWay: 0, noLeftTurn: 0 };
  for (const row of controlsOf(world)) totals[row.control] += 1;
  return totals;
}

export function controlLabelKey(control: ControlType): string {
  return `traffic.control.${control}`;
}
