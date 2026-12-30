import * as THREE from 'three';
import data from '../data/signs.json';
import type { CityWarning } from '../engine/cityWarnings';
import { popupSeconds } from '../engine/warningLog';
import type { TerrainWorld, TileCoord } from '../engine/world';
import { LATE_MARKS, pinScale, pinShift, type MoreSigns, type SignKind, type SupplyPin } from '../render/supplyPins';
import type { Box } from '../ui/messageTiming';
import { MARKS } from './marks';
import { moreSigns, stoppedSigns } from './problems';
import { bubbleSpot, edgeSpot } from './spots';
import { SignTurns, type OpenBubble } from './turns';

/** What the scene says about the picture it draws. */
export interface SignCamera {
  camera: THREE.PerspectiveCamera;
  width: number;
  height: number;
  yaw: number;
  /** The camera's middle, in cells. */
  x: number;
  z: number;
  /** Changes when the camera does. */
  mark: string;
}
export interface GoodNews {
  text: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  /** Metres from the ground to the roof. */
  height: number;
}
export interface SignHost {
  warnings: () => readonly CityWarning[];
  clock: () => { day: number; hour: number };
  /** The words of a sign, so its reading time fits them. */
  text: (pin: SupplyPin) => string;
  sound: () => void;
}
export interface SignState {
  tool: boolean;
  quiet: boolean;
  phone: boolean;
  running: boolean;
}
export interface SignArrow {
  kind: SignKind;
  pin: SupplyPin;
}
interface Good extends GoodNews {
  left: number;
  id: number;
}

/**
 * The words over the signs and the arrows at the edge of the screen (`docs/specs/building-signs.md`). The scene draws
 * the signs and tells this class where the camera is; `SignBubbles.tsx` draws the words. Loaded after the game has started.
 */
export class SignLayer {
  readonly turns = new SignTurns();
  arrows: SignArrow[] = [];
  good: Good | null = null;
  shown = true;
  /** The parts of the page this class moves about: a bubble by its key, an arrow by its kind. */
  readonly boxes = new Map<string, HTMLElement>();
  readonly tips = new Map<string, HTMLElement>();
  private readonly listeners = new Set<() => void>();
  private view: SignCamera | null = null;
  private taken: Box[] = [];
  private area: Box = { left: 0, top: 0, right: 0, bottom: 0 };
  private mouse: { x: number; y: number } | null = null;
  private over: string | null = null;
  private hovered: { pin: SupplyPin; ms: number } | null = null;
  private offMs = 0;
  private quietGood = 0;
  private wanted: { x: number; z: number; kind?: SignKind; ms: number } | null = null;
  private count = 0;
  private placed = '';
  private readonly point = new THREE.Vector3();
  version = 0;

  constructor(
    private readonly world: TerrainWorld,
    private readonly host: SignHost,
  ) {
    Object.assign(LATE_MARKS, MARKS);
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  snapshot = (): number => this.version;
  private changed(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  /** The problems the scene has to draw beside the utilities. */
  more(): MoreSigns {
    return moreSigns(this.world, this.host.warnings(), this.host.clock().day);
  }
  stopped() {
    return stoppedSigns(this.world, this.host.warnings());
  }
  /** Changes when the signs may have, so the scene does not work them out for nothing. */
  mark(): unknown[] {
    return [this.host.warnings(), this.world.fires.filter((fire) => !fire.out).length];
  }

  sync(pins: readonly SupplyPin[]): void {
    if (this.turns.sync(pins, this.host.clock().hour)) this.host.sound();
    // The mouse may still rest on the same sign, drawn afresh.
    const same = this.hovered && this.turns.now(this.hovered.pin);
    this.hovered = same && this.hovered ? { ...this.hovered, pin: same } : null;
    this.placed = '';
    this.changed();
  }

  /** Every picture: the words follow their signs. Cheap when the camera stands still. */
  frame(view: SignCamera): void {
    this.view = view;
    if (this.placed === view.mark) return;
    this.place();
  }

  private screen(x: number, z: number, top: number): { x: number; y: number; front: boolean } {
    const { camera, width, height } = this.view!;
    const m = this.world.cellMeters;
    const half = (this.world.size * m) / 2;
    this.point.set(x * m - half, top, z * m - half).project(camera);
    return { x: ((this.point.x + 1) / 2) * width, y: ((1 - this.point.y) / 2) * height, front: this.point.z <= 1 };
  }

  /** The tip of a sign and its height in pixels; the hourglass stands beside its building's other sign. */
  private tip(pin: SupplyPin): { x: number; y: number; size: number; front: boolean } {
    const { camera, height } = this.view!;
    const size = (pinScale(pin) * height) / (2 * Math.tan((camera.fov * Math.PI) / 360));
    const at = this.screen(pin.x, pin.z, pin.top);
    return { ...at, x: at.x + pinShift(pin) * size, size };
  }

  private onScreen = (pin: SupplyPin): boolean => {
    const at = this.tip(pin);
    const { area } = this;
    return at.front && at.x >= area.left && at.x <= area.right && at.y >= area.top && at.y - at.size * 0.5 <= area.bottom;
  };

  private sizeOf(key: string): { width: number; height: number } {
    const box = this.boxes.get(key);
    const width = Math.min(data.bubble.width, this.area.right - this.area.left);
    return box && box.offsetHeight > 0 ? { width: box.offsetWidth, height: box.offsetHeight } : { width, height: data.bubble.height };
  }

  private boxOf(key: string, pin: SupplyPin, taken: readonly Box[] = []): Box | null {
    const at = this.tip(pin);
    return bubbleSpot(at.x, at.y, at.size, this.sizeOf(key), this.area, taken);
  }

  /** Where the open bubbles stand: each clear of the panels and of the ones before it. The same sum decides whether another one fits. */
  private layout(open: readonly OpenBubble[]): Map<string, Box> {
    const boxes = new Map<string, Box>();
    for (const item of open) {
      // What the player asked for shows even when it has to stand over something.
      const box = this.boxOf(item.key, item.pin, [...this.taken, ...boxes.values()]) ?? (item.by === 'self' ? null : this.boxOf(item.key, item.pin));
      if (box) boxes.set(item.key, box);
    }
    return boxes;
  }

  private fits = (pin: SupplyPin, open: readonly OpenBubble[]): boolean => {
    const mine = this.turns.open.find((item) => item.pin === pin);
    const box = this.boxOf(mine?.key ?? pin.keys![0], pin, [...this.taken, ...this.layout(open).values()]);
    if (!box) return false;
    // Words that open by themselves never slip under the mouse, where a click was meant for the map.
    const { mouse } = this;
    return mine !== undefined || !mouse || mouse.x < box.left - 8 || mouse.x > box.right + 8 || mouse.y < box.top - 8 || mouse.y > box.bottom + 8;
  };

  /** Every tenth of a second. `area` is the part of the screen free of bars, `taken` the open panels. */
  step(ms: number, state: SignState, area: Box, taken: Box[]): void {
    if (!this.view || !this.shown) return;
    this.area = area;
    this.taken = taken;
    const { turns, view } = this;
    let news = false;
    this.quietGood = Math.max(0, this.quietGood - ms);
    if (this.good && state.running) this.good.left -= ms;
    if (this.good && (this.good.left <= 0 || state.tool || !this.goodSpot(this.good))) {
      this.good = null;
      news = true;
    }
    const overOpen = this.hovered ? turns.open.find((item) => this.hovered!.pin.keys?.includes(item.key))?.key : undefined;
    const held = this.over ?? overOpen ?? null;
    if (state.tool) this.wanted = this.hovered = null;
    if (this.hovered && !overOpen) {
      this.hovered.ms += ms;
      if (this.hovered.ms >= data.hover.openSeconds * 1000) {
        turns.ask(this.hovered.pin, 'hover', this.seconds(this.hovered.pin), state.phone);
        news = true;
      }
    }
    // Away from every sign and bubble: a sign that is about to open counts as being on it.
    this.offMs = held || this.hovered ? 0 : this.offMs + ms;
    const loose = turns.open.find((item) => item.by === 'hover');
    if (loose && held !== loose.key && this.offMs >= data.hover.closeSeconds * 1000) {
      turns.close(loose.key);
      news = true;
    }
    if (this.wanted) {
      this.wanted.ms -= ms;
      const pin = turns.near(this.wanted.x, this.wanted.z, 4, this.wanted.kind) ?? turns.near(this.wanted.x, this.wanted.z, 1.5);
      if (pin && this.onScreen(pin)) {
        turns.ask(pin, 'show', this.seconds(pin), state.phone);
        this.wanted = null;
        news = true;
      } else if (this.wanted.ms <= 0) this.wanted = null;
    }
    if (turns.step({ ms, running: state.running, tool: state.tool, quiet: state.quiet, phone: state.phone, held, seconds: this.seconds, onScreen: this.onScreen, fits: this.fits })) news = true;
    const arrows = turns.away(this.onScreen, view.x, view.z, state.phone ? data.arrows.mostPhone : data.arrows.most).map((pin): SignArrow => ({ kind: pin.keys![0].split(':')[0] as SignKind, pin }));
    if (arrows.map((item) => item.pin.keys![0] + item.pin.count).join() !== this.arrows.map((item) => item.pin.keys![0] + item.pin.count).join()) news = true;
    this.arrows = arrows;
    if (news) this.changed();
    this.place();
  }

  private seconds = (pin: SupplyPin): number => popupSeconds(this.host.text(pin));

  /** Put every bubble and arrow where it belongs now. */
  place(): void {
    if (!this.view) return;
    this.placed = this.view.mark;
    const put = (element: HTMLElement | undefined, box: { left: number; top: number } | null) => {
      if (!element) return;
      element.style.visibility = box ? '' : 'hidden';
      if (box) element.style.transform = `translate(${Math.round(box.left)}px, ${Math.round(box.top)}px)`;
    };
    const boxes = this.layout(this.turns.open);
    for (const item of this.turns.open) put(this.boxes.get(item.key), boxes.get(item.key) ?? null);
    if (this.good) put(this.boxes.get('good'), this.goodSpot(this.good));
    // An arrow keeps off the panels, the open words and the other arrows.
    const used = [...this.taken, ...boxes.values()];
    for (const arrow of this.arrows) {
      const { size } = data.arrows;
      const [dx, dy] = this.way(arrow.pin);
      const spot = edgeSpot(dx, dy, size, this.area, used);
      if (spot) used.push({ left: spot.x - size / 2, right: spot.x + size / 2, top: spot.y - size / 2, bottom: spot.y + size / 2 });
      put(this.boxes.get(`arrow:${arrow.kind}`), spot && { left: spot.x - size / 2, top: spot.y - size / 2 });
      const tip = this.tips.get(arrow.kind);
      if (tip) tip.style.transform = `rotate(${Math.atan2(dy, dx)}rad)`;
    }
  }

  /** The way to a place that is out of sight, as a direction on the screen. */
  private way(pin: SupplyPin): [number, number] {
    const { yaw, x, z } = this.view!;
    const at = this.screen(pin.x, pin.z, pin.top);
    let dx = at.x - (this.area.left + this.area.right) / 2;
    let dy = at.y - (this.area.top + this.area.bottom) / 2;
    // A place behind the camera has no point on the screen, so the ground says where it is.
    if (!at.front) {
      dx = (pin.x - x) * Math.cos(yaw) - (pin.z - z) * Math.sin(yaw);
      dy = (pin.x - x) * Math.sin(yaw) + (pin.z - z) * Math.cos(yaw);
    }
    const length = Math.hypot(dx, dy) || 1;
    return [dx / length, dy / length];
  }

  private goodSpot(item: GoodNews): Box | null {
    const at = this.screen((item.x0 + item.x1 + 1) / 2, (item.z0 + item.z1 + 1) / 2, this.world.cellHeight(item.x0, item.z0) + item.height);
    if (!at.front || at.x < this.area.left || at.x > this.area.right || at.y < this.area.top || at.y > this.area.bottom) return null;
    const box = this.boxes.get('good');
    return bubbleSpot(at.x, at.y, 0, { width: box?.offsetWidth || 200, height: box?.offsetHeight || 40 }, this.area, [...this.taken, ...this.layout(this.turns.open).values()]);
  }

  /** Good news about buildings: the first one in sight gets a green bubble, now and then. Returns the one that was shown. */
  cheer<T extends GoodNews>(items: readonly T[], state: Pick<SignState, 'tool' | 'quiet'>): T | null {
    if (!this.view || !this.shown || state.tool || state.quiet || this.good || this.quietGood > 0) return null;
    const item = items.find((news) => this.goodSpot(news) !== null);
    if (!item) return null;
    this.count += 1;
    this.good = { ...item, left: data.good.seconds * 1000, id: this.count };
    this.quietGood = data.good.gapSeconds * 1000;
    this.changed();
    return item;
  }

  /** The mouse rests on a sign, or on none. */
  hover(pin: SupplyPin | null): void {
    if (pin === this.hovered?.pin) return;
    this.hovered = pin?.keys?.length ? { pin, ms: 0 } : null;
  }
  noteMouse(at: { x: number; y: number } | null): void {
    this.mouse = at;
  }
  /** The mouse or the keyboard is in a bubble. */
  hold(key: string | null): void {
    this.over = key;
  }

  /** A finger on a sign: true when it opened the words, so the building's card stays closed. */
  tap(pin: SupplyPin, phone: boolean): boolean {
    if (!pin.keys?.length || this.turns.isOpen(pin)) return false;
    this.turns.ask(pin, 'tap', this.seconds(pin), phone);
    this.changed();
    return true;
  }

  /** A Show button: once the camera is there, the words open. */
  show(tile: TileCoord, kind?: SignKind): void {
    this.wanted = { x: tile.x + 0.5, z: tile.z + 0.5, kind, ms: data.showWaitSeconds * 1000 };
  }

  close(key?: string): void {
    this.turns.close(key);
    this.over = null;
    this.hovered = null;
    this.changed();
  }

  /** Photo mode, Walk and Drive have no signs. */
  setShown(shown: boolean): void {
    if (this.shown === shown) return;
    this.shown = shown;
    if (!shown) {
      this.turns.close();
      this.arrows = [];
      this.good = null;
    }
    this.changed();
  }
}
