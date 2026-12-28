import type { Command } from './commands';
import { CommandBus } from './commands';
import {
  SAND_INDEX,
  TOOL_BY_ID,
  brushKeyForTool,
  brushWeight,
  costMultiplier,
  newWaterLevel,
  previewTerrain,
  riseRate,
  stampDiameter,
  type TerrainPreview,
  type TerrainToolDef,
  type TerrainToolId,
} from './terrainTools';
import { CELL_AREA, CELL_METERS, TERRAIN, type TerrainWorld, type TileCoord } from './world';

export interface EditorOptions {
  brushKey: string;
  strength: number;
  soft: boolean;
  width?: number;
  /** Level target height from the eyedropper; null = the drag start height. */
  targetHeight?: number | null;
}

export interface EditorResult {
  ok: boolean;
  changed: boolean;
  spent: number;
  reasonKey?: string;
  reasonVars?: Record<string, string | number>;
}

const NOTHING: EditorResult = { ok: true, changed: false, spent: 0 };

function toolDef(toolId: TerrainToolId): TerrainToolDef {
  return TOOL_BY_ID.get(toolId) as TerrainToolDef;
}

function isOneShot(tool: TerrainToolDef): boolean {
  return tool.shape === 'line' || tool.shape === 'rect' || tool.shape === 'stamp';
}

function hash(x: number, z: number): number {
  let h = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clampHeight = (value: number) => Math.min(TERRAIN.maxHeight, Math.max(TERRAIN.minHeight, value));

/**
 * A terrain stroke. It changes the world live while the pointer is held,
 * charges the real cost of what changed, and records exactly one undo step
 * (with the exact amount spent) when the stroke ends.
 */
export class TerrainEditor {
  readonly world: TerrainWorld;
  readonly bus: CommandBus;

  active = false;
  toolId: TerrainToolId | null = null;
  start: TileCoord | null = null;
  last: TileCoord | null = null;
  options: EditorOptions = { brushKey: 'M', strength: 50, soft: true };

  private beforeHeights = new Map<number, number>();
  private beforeWater = new Map<number, number>();
  private beforeTypes = new Map<number, number>();
  private occupants = new Map<number, string | null>();
  private spent = 0;
  private lastReason: string | null = null;
  /** Height of the start cell when the stroke began. */
  private startHeight = 0;

  constructor(world: TerrainWorld, bus: CommandBus) {
    this.world = world;
    this.bus = bus;
  }

  get isActive(): boolean {
    return this.active;
  }

  /** Money spent so far in the current stroke. */
  get strokeSpent(): number {
    return this.spent;
  }

  /**
   * What the stroke that just finished found before it wrote, so a caller with its own history (the
   * map editor) can record the same step. Empty until a stroke ends; cleared when the next begins.
   */
  get strokeBefore(): {
    heights: ReadonlyMap<number, number>;
    types: ReadonlyMap<number, number>;
    water: ReadonlyMap<number, number>;
  } {
    return this.committed;
  }

  /** What the last committed stroke changed, kept past the stroke's own scratch maps. */
  private committed: {
    heights: Map<number, number>;
    types: Map<number, number>;
    water: Map<number, number>;
  } = { heights: new Map(), types: new Map(), water: new Map() };

  begin(toolId: TerrainToolId, tile: TileCoord, options: EditorOptions): EditorResult {
    if (this.active) this.finish();
    this.resetStroke();
    this.options = { ...options };
    const check = this.preview(tile, toolId, options, null);
    // A Lake or Canal may start on water and drag out onto land; the shape is checked on release.
    const startsOnWater = check.reasonKey === 'msg.terrain.alreadyWater' && isOneShot(toolDef(toolId));
    if (!check.allowed && !startsOnWater) {
      return { ok: false, changed: false, spent: 0, reasonKey: check.reasonKey ?? undefined, reasonVars: check.reasonVars };
    }
    this.active = true;
    this.toolId = toolId;
    this.start = { ...tile };
    this.last = { ...tile };
    this.startHeight = this.world.cellHeight(tile.x, tile.z);
    const tool = toolDef(toolId);
    if (tool.shape === 'stamp') {
      const result = this.apply(tile, 1);
      this.finish();
      return result;
    }
    return NOTHING;
  }

  /**
   * Called every frame while the pointer is held. Brush tools change the ground
   * here. `steps` (Ctrl held) makes Raise/Lower move in whole 1 m steps.
   */
  tick(tile: TileCoord, dtSeconds: number, steps = false): EditorResult {
    if (!this.active || !this.toolId) return NOTHING;
    this.last = { ...tile };
    if (isOneShot(toolDef(this.toolId))) return NOTHING;
    this.steps = steps;
    return this.apply(tile, Math.max(0.001, Math.min(0.25, dtSeconds)));
  }

  private steps = false;
  /** Height built up toward the next 1 m step while Ctrl is held. */
  private stepCarry = 0;

  /** Release / Esc / tool switch. Line and rectangle tools apply their shape now. */
  finish(tile?: TileCoord): EditorResult {
    if (!this.active || !this.toolId) return NOTHING;
    if (tile) this.last = { ...tile };
    const tool = toolDef(this.toolId);
    let result = NOTHING;
    if (isOneShot(tool) && tool.shape !== 'stamp') {
      result = this.apply(this.last ?? (this.start as TileCoord), 1);
    }
    this.active = false;
    this.commit();
    return result;
  }

  preview(tile: TileCoord | null, toolId: TerrainToolId, options: EditorOptions, dragStart?: TileCoord | null): TerrainPreview {
    const start = dragStart === undefined ? (this.active && this.toolId === toolId ? this.start : null) : dragStart;
    return previewTerrain(this.world, toolId, tile, {
      brushKey: options.brushKey,
      strength: options.strength,
      soft: options.soft,
      width: options.width,
      dragStart: start,
      money: this.world.treasury,
      mode: this.world.meta.mode,
      residents: this.world.population,
      targetHeight: options.targetHeight,
      startHeight: start && this.active ? this.startHeight : undefined,
    });
  }

  private resetStroke(): void {
    this.active = false;
    this.toolId = null;
    this.start = null;
    this.last = null;
    // New maps (not clear()) so a committed command keeps its own copies.
    this.beforeHeights = new Map();
    this.beforeWater = new Map();
    this.beforeTypes = new Map();
    this.occupants = new Map();
    this.spent = 0;
    this.lastReason = null;
    this.steps = false;
    this.stepCarry = 0;
  }

  private recordCellIndex(index: number): void {
    if (this.beforeWater.has(index)) return;
    const { x, z } = this.world.cellFromIndex(index);
    this.occupants.set(index, this.world.occupantKeyAt(x, z));
    this.beforeWater.set(index, this.world.waterLevels[index]);
    this.beforeTypes.set(index, this.world.types[index]);
  }

  private recordCorner(corner: number): void {
    if (!this.beforeHeights.has(corner)) this.beforeHeights.set(corner, this.world.heights[corner]);
  }

  /** Charge money; never goes below zero. Returns false when the money ran out. */
  private charge(amount: number): boolean {
    if (this.world.treasury === null || !(amount > 0)) return true;
    const rounded = Math.round(amount * 100) / 100;
    const paid = Math.min(rounded, this.world.treasury);
    this.world.treasury = Math.round((this.world.treasury - paid) * 100) / 100;
    this.spent = Math.round((this.spent + paid) * 100) / 100;
    return paid >= rounded && this.world.treasury > 0;
  }

  private stop(reasonKey: string, reasonVars?: Record<string, string | number>): EditorResult {
    this.active = false;
    this.commit();
    return { ok: false, changed: false, spent: this.spent, reasonKey, reasonVars };
  }

  /**
   * Set a corner height unless it touches a building/road cell. Returns the
   * ground volume moved: each corner stands for one cell's area of ground.
   */
  private setCorner(x: number, z: number, value: number): number {
    if (!this.world.inCornerBounds(x, z) || this.world.cornerLocked(x, z)) return 0;
    if (!Number.isFinite(value)) {
      // terrain.md aspect 15: never store a broken height; keep the old one and report it.
      console.warn('[terrain] ignored a non-finite height', { x, z, value });
      return 0;
    }
    const corner = this.world.cornerIndex(x, z);
    this.recordCorner(corner);
    const before = this.world.heights[corner];
    const next = clampHeight(value);
    this.world.heights[corner] = next;
    return Math.abs(next - before) * CELL_AREA;
  }

  private apply(tile: TileCoord, dtSeconds: number): EditorResult {
    if (!this.toolId || !this.start) return NOTHING;
    const world = this.world;
    const tool = toolDef(this.toolId);
    const toolId = this.toolId;
    const preview = this.preview(tile, toolId, this.options);
    if (!preview.allowed) {
      const reason = preview.reasonKey ?? 'msg.place.offMap';
      if (reason === 'msg.money.notEnough') return this.stop(reason, preview.reasonVars);
      // A Pond brush held over the water it just made: nothing more to do, no message.
      if (reason === 'msg.terrain.alreadyWater' && tool.shape === 'brush') return { ok: true, changed: false, spent: this.spent };
      // Max height, held cells etc.: the stroke stays open, the message shows once.
      if (reason === this.lastReason) return { ok: false, changed: false, spent: this.spent };
      this.lastReason = reason;
      return { ok: false, changed: false, spent: this.spent, reasonKey: reason, reasonVars: preview.reasonVars };
    }
    this.lastReason = null;
    const cells = preview.freeCells;
    if (cells.length === 0) return NOTHING;

    const mult = costMultiplier(world.meta.mode);
    const strength = this.options.strength / 100;
    for (const cell of cells) this.recordCellIndex(world.cellIndex(cell.x, cell.z));
    const brushKey = brushKeyForTool(tool, this.options.brushKey);
    let cost = 0;

    // Each corner takes the strongest change asked for by any cell around it.
    const cornerTargets = new Map<number, { x: number; z: number; value: number; weight: number }>();
    const want = (x: number, z: number, value: number, weight: number) => {
      const corner = world.cornerIndex(x, z);
      const current = cornerTargets.get(corner);
      if (!current || weight > current.weight) cornerTargets.set(corner, { x, z, value, weight });
    };
    const forCorners = (cell: TileCoord, fn: (x: number, z: number) => void) => {
      fn(cell.x, cell.z);
      fn(cell.x + 1, cell.z);
      fn(cell.x, cell.z + 1);
      fn(cell.x + 1, cell.z + 1);
    };

    if ((toolId === 'raise' || toolId === 'lower') && this.steps) {
      // Ctrl: whole-metre terraces. Build up time, then move every corner one step.
      const sign = toolId === 'raise' ? 1 : -1;
      this.stepCarry += riseRate(this.options.strength) * dtSeconds;
      if (this.stepCarry < 1) return { ok: true, changed: false, spent: this.spent };
      this.stepCarry -= 1;
      for (const cell of cells) {
        forCorners(cell, (x, z) => {
          const current = world.cornerHeight(x, z);
          const snapped = sign > 0 ? Math.floor(current + 1e-6) + 1 : Math.ceil(current - 1e-6) - 1;
          want(x, z, snapped, 1);
        });
      }
    } else if (toolId === 'raise' || toolId === 'lower') {
      const sign = toolId === 'raise' ? 1 : -1;
      const rate = riseRate(this.options.strength) * dtSeconds;
      for (const cell of cells) {
        const weight = brushWeight(cell, tile, brushKey, this.options.soft);
        forCorners(cell, (x, z) => want(x, z, world.cornerHeight(x, z) + sign * rate * weight, weight));
      }
    } else if (toolId === 'level') {
      const target = this.options.targetHeight ?? this.startHeight;
      const step = Math.min(1, strength * dtSeconds * 3);
      for (const cell of cells) {
        const weight = brushWeight(cell, tile, brushKey, this.options.soft);
        forCorners(cell, (x, z) => {
          const current = world.cornerHeight(x, z);
          want(x, z, current + (target - current) * step * weight, weight);
        });
      }
    } else if (toolId === 'smooth' || toolId === 'erosion') {
      const factor = toolId === 'smooth' ? 2 : 1.4;
      const step = Math.min(1, strength * dtSeconds * factor);
      for (const cell of cells) {
        const weight = brushWeight(cell, tile, brushKey, this.options.soft);
        forCorners(cell, (x, z) => {
          const current = world.cornerHeight(x, z);
          let next = current + (this.neighbourAverage(x, z) - current) * step * weight;
          // Erosion also wears peaks down a little, like rain on soft ground.
          if (toolId === 'erosion' && next > this.neighbourAverage(x, z)) next -= 0.15 * step * weight;
          want(x, z, next, weight);
        });
      }
    } else if (toolId === 'slope') {
      const end = this.last ?? tile;
      const startHeight = this.startHeight;
      const endHeight = world.cellHeight(end.x, end.z);
      const dx = end.x - this.start.x;
      const dz = end.z - this.start.z;
      const lengthSquared = dx * dx + dz * dz || 1;
      for (const cell of cells) {
        forCorners(cell, (x, z) => {
          const t = Math.max(0, Math.min(1, ((x - 0.5 - this.start!.x) * dx + (z - 0.5 - this.start!.z) * dz) / lengthSquared));
          want(x, z, startHeight + (endHeight - startHeight) * t, 1);
        });
      }
    } else if (toolId === 'flat-lot') {
      const target = this.startHeight;
      for (const cell of cells) forCorners(cell, (x, z) => want(x, z, target, 1));
    } else if (toolId === 'hill' || toolId === 'mountain') {
      const height = toolId === 'hill' ? TERRAIN.forms.hillHeight : TERRAIN.forms.mountainHeight;
      const radius = stampDiameter(toolId) / 2;
      const noise = TERRAIN.forms.stampNoise;
      for (const cell of cells) {
        forCorners(cell, (x, z) => {
          const ddx = x - (tile.x + 0.5);
          const ddz = z - (tile.z + 0.5);
          const distance = Math.sqrt(ddx * ddx + ddz * ddz) / radius;
          if (distance > 1) return;
          // A smooth bump with a little procedural roughness (gullies).
          const bump = Math.pow(Math.cos((distance * Math.PI) / 2), 2);
          const rough = 1 - noise + noise * 2 * hash(x, z);
          want(x, z, world.cornerHeight(x, z) + height * bump * rough, 1);
        });
      }
    } else if (toolId === 'pond' || toolId === 'lake' || toolId === 'canal') {
      // New water joins any water it touches at that body's level (one body, one level).
      const { level, bed, mixed } = newWaterLevel(world, toolId, cells, this.startHeight);
      // Cells that are already water are left alone: no deeper dig, no new charge.
      const dry = cells.filter((cell) => !world.isWater(cell.x, cell.z));
      for (const cell of dry) forCorners(cell, (x, z) => want(x, z, Math.min(world.cornerHeight(x, z), bed), 1));
      // Water levels are set after the ground is dug (below).
      cost +=
        toolId === 'canal'
          ? dry.length * CELL_METERS * TERRAIN.cost.canalPerMetre
          : dry.length * CELL_AREA * TERRAIN.cost.waterFillPerSquareMetre;
      this.pendingWater = { cells: dry, level, mixed };
    } else if (toolId === 'beach') {
      let newSand = 0;
      for (const cell of cells) {
        if (world.typeIndexAt(cell.x, cell.z) !== SAND_INDEX) {
          newSand += 1;
          world.setType(cell.x, cell.z, SAND_INDEX);
        }
      }
      cost += newSand * CELL_AREA * TERRAIN.cost.beachPerSquareMetre;
      // Ease the shore into a gentle sand slope when water is near.
      const nearWater = cells.some((cell) => {
        for (let dz = -2; dz <= 2; dz += 1) {
          for (let dx = -2; dx <= 2; dx += 1) if (world.isWater(cell.x + dx, cell.z + dz)) return true;
        }
        return false;
      });
      if (nearWater) {
        const step = Math.min(1, strength * dtSeconds * 2);
        for (const cell of cells) {
          if (world.isWater(cell.x, cell.z)) continue;
          forCorners(cell, (x, z) => {
            const current = world.cornerHeight(x, z);
            want(x, z, current + (this.neighbourAverage(x, z) - current) * step, 1);
          });
        }
      }
    } else if (toolId === 'fill-water') {
      const body = world.waterBodyCells(cells);
      for (const index of body) {
        this.recordCellIndex(index);
        world.waterLevels[index] = -Infinity;
      }
      cost += body.length * CELL_AREA * TERRAIN.cost.waterFillPerSquareMetre;
      world.markCellsDirty(body.map((index) => world.cellFromIndex(index)));
    }

    let volume = 0;
    for (const target of cornerTargets.values()) volume += this.setCorner(target.x, target.z, target.value);

    // Ground raised above a water surface leaves no hidden water behind (B-05).
    this.drainBuriedWater(cornerTargets.values());

    if (this.pendingWater) {
      const { level, mixed } = this.pendingWater;
      for (const cell of this.pendingWater.cells) {
        this.recordCellIndex(world.cellIndex(cell.x, cell.z));
        world.setWaterLevel(cell.x, cell.z, level);
      }
      // Two bodies with different levels just met: even the whole body out.
      if (mixed) this.levelBody(this.pendingWater.cells, level);
      this.pendingWater = null;
    }

    if (toolId === 'hill') cost = TERRAIN.cost.hillStamp;
    else if (toolId === 'mountain') cost = TERRAIN.cost.mountainStamp;
    else if (toolId === 'erosion') cost = TERRAIN.cost.erosionPerSecond * dtSeconds;
    else if (toolId === 'smooth') cost = volume * TERRAIN.cost.perCubicMetre * TERRAIN.cost.smoothFactor;
    else if (toolId === 'pond' || toolId === 'lake') cost += volume * TERRAIN.cost.perCubicMetre;
    else if (toolId !== 'canal' && toolId !== 'beach' && toolId !== 'fill-water') {
      cost = volume * TERRAIN.cost.perCubicMetre;
    }

    world.markCellsDirty(cells);
    world.touch();
    const enough = this.charge(cost * mult);
    if (!enough) {
      return this.stop('msg.money.notEnough', { cost: Math.ceil(cost * mult) });
    }
    return { ok: true, changed: volume > 0 || cost > 0, spent: this.spent };
  }

  private pendingWater: { cells: TileCoord[]; level: number; mixed: boolean } | null = null;

  /** Clear stored water from cells around moved corners whose ground is now at or above it. */
  private drainBuriedWater(corners: Iterable<{ x: number; z: number }>): void {
    const world = this.world;
    const seen = new Set<number>();
    const drained: TileCoord[] = [];
    for (const corner of corners) {
      for (let dz = -1; dz <= 0; dz += 1) {
        for (let dx = -1; dx <= 0; dx += 1) {
          const x = corner.x + dx;
          const z = corner.z + dz;
          if (!world.inBounds(x, z)) continue;
          const index = world.cellIndex(x, z);
          if (seen.has(index)) continue;
          seen.add(index);
          const level = world.waterLevels[index];
          if (!Number.isFinite(level) || world.isWater(x, z)) continue;
          this.recordCellIndex(index);
          world.waterLevels[index] = -Infinity;
          drained.push({ x, z });
        }
      }
    }
    if (drained.length > 0) world.markCellsDirty(drained);
  }

  /** Set every cell of the connected body to one level; cells left above it go dry. */
  private levelBody(cells: TileCoord[], level: number): void {
    const world = this.world;
    const body = world.waterBodyCells(cells);
    for (const index of body) {
      this.recordCellIndex(index);
      world.waterLevels[index] = level > world.cellHeightAtIndex(index) + 0.01 ? level : -Infinity;
    }
    world.markCellsDirty(body.map((index) => world.cellFromIndex(index)));
  }

  private neighbourAverage(cx: number, cz: number): number {
    let total = 0;
    let count = 0;
    for (let dz = -1; dz <= 1; dz += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (!this.world.inCornerBounds(cx + dx, cz + dz)) continue;
        total += this.world.cornerHeight(cx + dx, cz + dz);
        count += 1;
      }
    }
    return count > 0 ? total / count : this.world.cornerHeight(cx, cz);
  }

  /** Turn the finished stroke into one undo step. A stroke that changed nothing makes no step. */
  private commit(): void {
    const world = this.world;
    const afterHeights = new Map<number, number>();
    const beforeHeights = new Map<number, number>();
    for (const [corner, before] of this.beforeHeights) {
      const after = world.heights[corner];
      if (after !== before) {
        beforeHeights.set(corner, before);
        afterHeights.set(corner, after);
      }
    }
    const beforeWater = new Map<number, number>();
    const afterWater = new Map<number, number>();
    for (const [index, before] of this.beforeWater) {
      const after = world.waterLevels[index];
      if (after !== before) {
        beforeWater.set(index, before);
        afterWater.set(index, after);
      }
    }
    const beforeTypes = new Map<number, number>();
    const afterTypes = new Map<number, number>();
    for (const [index, before] of this.beforeTypes) {
      const after = world.types[index];
      if (after !== before) {
        beforeTypes.set(index, before);
        afterTypes.set(index, after);
      }
    }
    const spent = this.spent;
    const occupants = this.occupants;
    const toolId = this.toolId;
    this.committed = { heights: beforeHeights, types: beforeTypes, water: beforeWater };
    this.resetStroke();
    if (beforeHeights.size === 0 && beforeWater.size === 0 && beforeTypes.size === 0 && spent === 0) return;

    const touched: TileCoord[] = [];
    for (const index of new Set([...occupants.keys()])) touched.push(world.cellFromIndex(index));
    for (const corner of beforeHeights.keys()) {
      touched.push({ x: Math.min(world.size - 1, corner % world.sizePlus), z: Math.min(world.size - 1, Math.floor(corner / world.sizePlus)) });
    }
    const restore = (heights: Map<number, number>, water: Map<number, number>, types: Map<number, number>) => {
      for (const [index, value] of heights) world.heights[index] = value;
      for (const [index, value] of water) world.waterLevels[index] = value;
      for (const [index, value] of types) world.types[index] = value;
      world.markCellsDirty(touched);
      world.touch();
    };
    const stillClear = () => {
      for (const [index, key] of occupants) {
        const { x, z } = world.cellFromIndex(index);
        if (world.occupantKeyAt(x, z) !== key) return { ok: false, reasonKey: 'msg.undo.blockedByLater' };
      }
      return { ok: true };
    };
    const command: Command & { toolId: TerrainToolId | null } = {
      labelKey: 'cmd.terrain',
      moneyDelta: -spent,
      toolId,
      do: () => {
        restore(afterHeights, afterWater, afterTypes);
        if (world.treasury !== null) world.treasury = Math.round((world.treasury - spent) * 100) / 100;
      },
      undo: () => {
        restore(beforeHeights, beforeWater, beforeTypes);
        if (world.treasury !== null) world.treasury = Math.round((world.treasury + spent) * 100) / 100;
      },
      canUndo: stillClear,
      canRedo: () => {
        const clear = stillClear();
        if (!clear.ok) return clear;
        if (world.treasury !== null && world.treasury < spent) {
          return { ok: false, reasonKey: 'msg.money.notEnough', reasonVars: { cost: Math.ceil(spent) } };
        }
        return { ok: true };
      },
    };
    this.bus.push(command);
  }
}
