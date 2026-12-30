import signs from '../data/signs.json';
import { CARE } from '../engine/growingCare';
import { conditionOf } from '../engine/wear';
import { smokyHomes } from '../engine/smoke';
import * as THREE from 'three';
import { gapKey, supplyGaps } from '../engine/roadGaps';
import { CHECKLIST_ORDER } from '../engine/supplyInfo';
import type { UtilityCategoryId, UtilityReport } from '../engine/utilities';
import type { TerrainWorld } from '../engine/world';
import { drawnHeight } from './cityModels';
import { BREAK_MARK, BUILD_MARK, REPAIR_MARK, SMOKE_MARK, UTILITY_MARK, WAIT_MARK } from './utilityIcons';

/**
 * The pins over buildings that go without a utility (owner decision 2026-12-28). They keep one size on
 * the screen at any zoom, and close ones join into a single pin with a number, so a dark street reads at
 * a glance from far away and house by house from near.
 * A broken road that cuts buildings off has a red pin of its own over the hole (owner request 2026-12-28).
 */
/** High enough to clear the roof of any plant. */
const PLANT_TOP_METERS = 14;

/** The kinds the late part adds (src/signs/): it brings their drawings with it. */
export type LateKind = 'fire' | 'ill' | 'rest' | 'emptying' | 'declining' | 'cemeteryFull' | 'roadNearFull' | 'abandoned' | 'schoolFull' | 'cemeteryLow' | 'roadFilling' | 'tallFire';
export type PinKind = UtilityCategoryId | LateKind | 'break' | 'smoke' | 'worn' | 'poor' | 'broken' | 'wait' | `work-${number}`;
const RED_PINS: PinKind[] = ['break', 'broken', 'fire'];
/** A kind's name in signs.json: every step of a work ring is the same kind, and so is a stopped rebuild. */
export type SignKind = Exclude<PinKind, `work-${number}`> | 'work' | 'rebuildStopped';
export const SIGN_ORDER = Object.keys(signs.order) as SignKind[];
export type SignLevel = 'now' | 'soon' | 'hint' | 'work';
export const signKind = (pin: Pick<SupplyPin, 'kind' | 'stopped'>): SignKind => (pin.stopped ? 'rebuildStopped' : pin.kind.startsWith('work-') ? 'work' : (pin.kind as SignKind));
export const signLevel = (pin: SupplyPin): SignLevel => (pin.stopped === 'soon' ? 'soon' : (signs.order[signKind(pin)] as SignLevel));
const worst = (kinds: readonly SignKind[]): SignKind[] => [...kinds].sort((a, b) => SIGN_ORDER.indexOf(a) - SIGN_ORDER.indexOf(b));

/** What the late part knows beyond the utilities: problems by building, and those that stand on a road or a service. */
export interface MoreSigns {
  byBuilding: ReadonlyMap<string, LateKind[]>;
  places: SupplyPin[];
}
export interface SupplyPin {
  kind: PinKind;
  /** Tile position, and the height of the tallest roof under the pin in metres. */
  x: number;
  z: number;
  top: number;
  count: number;
  /** One building the pin stands for: what a click opens. */
  buildingId: string;
  /** Set when the pin stands over a plant that has no road: what a click opens instead. */
  plantId?: string;
  /** Set when the pin stands over a site of the builder teams (sitePins.ts). */
  siteId?: string;
  /** Set on the signs of the zone builders: smaller, and joined from further away. */
  zone?: true;
  /** Set on homes whose rebuilding stands still: serious, or only paused by the player. */
  stopped?: 'now' | 'soon';
  /** `kind:place` for each place the sign stands for, and for what those places hide behind it. */
  keys?: string[];
  hidden?: string[];
}

/** The first thing to fix for one building, in the checklist's order. */
export function firstLack(report: UtilityReport, id: string): UtilityCategoryId | null {
  const supply = report.byBuilding[id];
  return supply ? (CHECKLIST_ORDER.find((kind) => !supply[kind]) ?? null) : null;
}

/** Tiles a pin covers at a camera distance, as a power of two so pins do not jump about while zooming. */
export function pinCell(zoom: number): number {
  return Math.min(64, Math.max(1, 2 ** Math.round(Math.log2(zoom / 130))));
}

export function supplyPins(world: TerrainWorld, report: UtilityReport, cell: number, more?: MoreSigns | null): SupplyPin[] {
  const wanted = new Set(report.attention);
  const groups = new Map<string, { pin: SupplyPin; sumX: number; sumZ: number; members: { id: string; x: number; z: number }[] }>();
  // A finished plant or dam with no road stands still, and only a pin says so on the map (play-test 45, 49, 75).
  const idle: SupplyPin[] = [];
  for (const record of world.utilities) {
    const condition = record.state === 'constructing' ? 'good' : conditionOf(record);
    const [kind, ...rest] = worst([...(record.state === 'waitingRoad' ? ['break' as const] : []), ...(condition === 'good' ? [] : [condition])]);
    if (!kind) continue;
    idle.push({
      kind: kind as PinKind, x: (record.x0 + record.x1 + 1) / 2, z: (record.z0 + record.z1 + 1) / 2, top: world.cellHeight(record.x0, record.z0) + PLANT_TOP_METERS, count: 1, buildingId: '', plantId: record.id,
      keys: [`${kind}:${record.id}`], hidden: rest.map((item) => `${item}:${record.id}`),
    });
  }
  if (more) idle.push(...more.places);
  // Homes in thick smoke get a sign too, once the city is big enough for it to matter (growing-care.md).
  const smoky = smokyHomes(world);
  if (wanted.size === 0 && smoky.size === 0 && !more?.byBuilding.size) return idle;
  const gaps = supplyGaps(world);
  const breaks = new Map<string, SupplyPin>();
  for (const building of world.buildings) {
    const { id } = building;
    const late = more?.byBuilding.get(id);
    const dark = wanted.has(id);
    if (!late && !dark && !smoky.has(id)) continue;
    const supply = dark ? report.byBuilding[id] : undefined;
    const lacks = supply ? CHECKLIST_ORDER.filter((item) => !supply[item]) : [];
    const all: SignKind[] = [...(late ?? []), ...lacks, ...(smoky.has(id) ? (['smoke'] as const) : [])];
    if (all.length === 0) continue;
    const [first, ...rest] = all.length > 1 ? worst(all) : all;
    const kind = first as PinKind;
    // The hole in the road keeps its own pin, also when the home shows something worse.
    const lack = lacks[0];
    const gap = !lack || lack === 'sewage' ? undefined : gaps[lack].get(id);
    if (gap && !breaks.has(gapKey(gap))) {
      const at = gap.tiles[Math.floor(gap.tiles.length / 2)];
      breaks.set(gapKey(gap), { kind: 'break', x: at.x + 0.5, z: at.z + 0.5, top: world.cellHeight(at.x, at.z) + 1, count: 1, buildingId: id, keys: [`break:${gapKey(gap)}`] });
    }
    const x = (building.x0 + building.x1 + 1) / 2;
    const z = (building.z0 + building.z1 + 1) / 2;
    const top = world.cellHeight(building.x0, building.z0) + drawnHeight(building) + 3;
    // Smoke covers whole streets at once, so its signs join over a far bigger block than a missing pipe's.
    const block = kind === 'smoke' ? Math.max(cell, CARE.smoke.pinTiles) : cell;
    const key = `${kind}:${Math.floor(x / block)}:${Math.floor(z / block)}`;
    let group = groups.get(key);
    if (!group) groups.set(key, (group = { pin: { kind, x, z, top, count: 0, buildingId: id, keys: [], hidden: [] }, sumX: 0, sumZ: 0, members: [] }));
    group.pin.count += 1;
    group.pin.top = Math.max(group.pin.top, top);
    group.pin.keys!.push(`${kind}:${id}`);
    for (const item of rest) group.pin.hidden!.push(`${item}:${id}`);
    group.sumX += x;
    group.sumZ += z;
    group.members.push({ id, x, z });
  }
  const joined = [...groups.values()].map(({ pin, sumX, sumZ, members }) => {
    const x = sumX / pin.count;
    const z = sumZ / pin.count;
    const away = (home: { x: number; z: number }) => Math.hypot(home.x - x, home.z - z);
    // A click opens the building nearest the pin, so the card and the pin are about the same place.
    return { ...pin, x, z, buildingId: members.reduce((best, home) => (away(home) < away(best) ? home : best)).id };
  });
  return [...joined, ...breaks.values(), ...idle];
}

/** A joined pin flies closer, where it comes apart. A smoke pin never does, so it opens a home's card, which names the cause. */
export const fliesCloser = (pin: SupplyPin): boolean => pin.count > 1 && pin.kind !== 'smoke';

/** The number on a joined pin. Few different texts, so few textures are ever made. */
export function pinCountText(count: number): string {
  if (count < 2) return '';
  if (count < 10) return String(count);
  if (count >= 100) return '99+';
  return `${Math.floor(count / 10) * 10}+`;
}

const SIZE = 128;

/** A sign's size on the screen: a hint is small, a missing pipe is big. */
export const pinScale = (pin: SupplyPin): number => (pin.kind === 'worn' ? 0.026 : pin.zone && pin.kind === 'wait' ? 0.03 : pin.siteId || pin.zone ? 0.034 : 0.04);
/** A home that waits to be rebuilt can lack power too: its hourglass stands beside that sign, not on it. In sign widths. */
export const pinShift = (pin: SupplyPin): number => (pin.zone && pin.kind === 'wait' ? 1 : 0);

/** The drawings of the late kinds; empty until that part has been loaded. */
export const LATE_MARKS: Partial<Record<PinKind, { path: string; color: string }>> = {};

/** The drawing on a pin, and its colour on the cream ones. */
export function markOf(kind: PinKind): { path: string; color: string } {
  const late = LATE_MARKS[kind];
  if (late) return late;
  if (kind === 'break') return { path: BREAK_MARK, color: '#ffffff' };
  if (kind === 'smoke') return { path: SMOKE_MARK, color: '#5d5a57' };
  if (kind === 'wait') return { path: WAIT_MARK, color: '#6b5138' };
  if (kind.startsWith('work-')) return { path: BUILD_MARK, color: '#2f6f8f' };
  if (kind === 'worn' || kind === 'poor' || kind === 'broken') return { path: REPAIR_MARK, color: kind === 'worn' ? '#8a5a08' : '#b3261e' };
  return UTILITY_MARK[kind as UtilityCategoryId];
}

/** Red is serious, amber can wait, and work is no alarm. */
export const EDGE = { now: '#b3261e', soon: '#a8660a', hint: '#8a5a08', work: '#b9ad98' } as const;

function pinTexture(kind: PinKind, label: string, level: SignLevel): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.beginPath();
    ctx.moveTo(64, 126);
    ctx.lineTo(42, 92);
    ctx.arc(64, 54, 44, Math.PI * 0.67, Math.PI * 0.33);
    ctx.closePath();
    ctx.fillStyle = RED_PINS.includes(kind) ? '#b3261e' : '#fff8ea';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = RED_PINS.includes(kind) ? '#fff8ea' : EDGE[level];
    ctx.stroke();
    if (kind.startsWith('work-')) {
      // The ring fills clockwise from the top while the work goes on.
      ctx.beginPath();
      ctx.arc(64, 54, 44, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * (Number(kind.slice(5)) + 0.5)) / 8);
      ctx.lineWidth = 12;
      ctx.strokeStyle = '#2f8f57';
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(64 - 29, 54 - 29);
    ctx.scale(58 / 24, 58 / 24);
    ctx.fillStyle = RED_PINS.includes(kind) ? '#ffffff' : markOf(kind).color;
    ctx.fill(new Path2D(markOf(kind).path));
    ctx.restore();
    if (label) {
      ctx.beginPath();
      ctx.roundRect(66, 2, 60, 40, 20);
      // Red is for what goes wrong; a number of building sites is no alarm.
      ctx.fillStyle = level === 'work' ? '#2f6f8f' : EDGE[level];
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 30px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 96, 23);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** The pins in the scene: sprites that are reused, with one material per symbol and number. */
export class SupplyPinLayer {
  readonly group = new THREE.Group();
  pins: SupplyPin[] = [];
  private readonly materials = new Map<string, THREE.SpriteMaterial>();

  private material(kind: PinKind, label: string, level: SignLevel): THREE.SpriteMaterial {
    const key = `${kind}:${label}:${level}`;
    let material = this.materials.get(key);
    if (!material) {
      material = new THREE.SpriteMaterial({
        map: pinTexture(kind, label, level),
        transparent: true,
        depthTest: false,
        depthWrite: false,
        sizeAttenuation: false,
      });
      this.materials.set(key, material);
    }
    return material;
  }

  set(pins: SupplyPin[], world: TerrainWorld): void {
    this.pins = pins;
    const half = (world.size * world.cellMeters) / 2;
    pins.forEach((pin, index) => {
      let sprite = this.group.children[index] as THREE.Sprite | undefined;
      if (!sprite) {
        sprite = new THREE.Sprite();
        sprite.center.set(0.5, 0);
        sprite.scale.set(0.04, 0.04, 1);
        this.group.add(sprite);
      }
      sprite.material = this.material(pin.kind, pinCountText(pin.count), signLevel(pin));
      sprite.position.set(pin.x * world.cellMeters - half, pin.top, pin.z * world.cellMeters - half);
      // The cause stays on top of the houses it darkens.
      sprite.renderOrder = RED_PINS.includes(pin.kind) ? 20 : 19;
      // Worn is only a hint, so its sign is small.
      sprite.scale.setScalar(pinScale(pin));
      sprite.center.set(0.5 - pinShift(pin), 0);
      sprite.visible = true;
    });
    for (let i = pins.length; i < this.group.children.length; i += 1) this.group.children[i].visible = false;
  }

  /** The pin drawn at a point of the canvas, nearest the camera first. */
  hit(px: number, py: number, camera: THREE.PerspectiveCamera, width: number, height: number): SupplyPin | null {
    if (!this.group.visible) return null;
    let best: { pin: SupplyPin; depth: number } | null = null;
    for (let i = 0; i < this.pins.length; i += 1) {
      const at = this.group.children[i].position.clone().project(camera);
      if (at.z > 1) continue;
      const size = ((this.pins[i].zone ? pinScale(this.pins[i]) : 0.04) * height) / (2 * Math.tan((camera.fov * Math.PI) / 360));
      const x = ((at.x + 1) / 2) * width + pinShift(this.pins[i]) * size;
      const y = ((1 - at.y) / 2) * height - size * 0.57;
      if (Math.hypot(px - x, py - y) <= size * 0.42 && (!best || at.z < best.depth)) best = { pin: this.pins[i], depth: at.z };
    }
    return best?.pin ?? null;
  }

  dispose(): void {
    for (const material of this.materials.values()) {
      material.map?.dispose();
      material.dispose();
    }
    this.materials.clear();
  }
}
