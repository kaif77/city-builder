import data from '../data/signs.json';
import { signLevel, SIGN_ORDER, type SignKind, type SupplyPin } from '../render/supplyPins';

/** Who opened a bubble: the game itself, the mouse, a finger, or a Show button. */
export type OpenedBy = 'self' | 'hover' | 'tap' | 'show';
export interface OpenBubble {
  key: string;
  pin: SupplyPin;
  by: OpenedBy;
  /** Real milliseconds of reading time it has left. */
  left: number;
}

export interface TurnView {
  /** Real milliseconds since the last look. */
  ms: number;
  /** False while the game is paused or the page is hidden: nobody loses reading time. */
  running: boolean;
  tool: boolean;
  quiet: boolean;
  phone: boolean;
  /** The bubble under the mouse, or with the keyboard in it. */
  held: string | null;
  seconds: (pin: SupplyPin) => number;
  onScreen: (pin: SupplyPin) => boolean;
  /** Is there room for its words: clear of panels, the mouse and the bubbles in `open`? */
  fits: (pin: SupplyPin, open: readonly OpenBubble[]) => boolean;
}

const keysOf = (pin: SupplyPin): string[] => pin.keys ?? [];
const kindOf = (key: string): SignKind => key.slice(0, key.indexOf(':')) as SignKind;
const rank = (key: string): number => SIGN_ORDER.indexOf(kindOf(key));
const opensItself = (pin: SupplyPin): boolean => signLevel(pin) === 'now' || signLevel(pin) === 'soon';

/** Whose words are on the map now, and who waits for a turn (building-signs.md §2 and §20). No drawing here. */
export class SignTurns {
  open: OpenBubble[] = [];
  /** Each problem whose sign has been up, with the last game hour it was true. */
  private readonly known = new Map<string, number>();
  private readonly waiting = new Set<string>();
  private byKey = new Map<string, SupplyPin>();
  private pins: readonly SupplyPin[] = [];
  private first = true;

  /** The signs as they stand now. Returns true when something serious is new. */
  sync(pins: readonly SupplyPin[], hour: number): boolean {
    this.pins = pins;
    this.byKey = new Map();
    const hidden = new Set<string>();
    let alarm = false;
    for (const pin of pins) {
      const keys = keysOf(pin);
      for (const key of keys) this.byKey.set(key, pin);
      for (const key of pin.hidden ?? []) hidden.add(key);
      if (!opensItself(pin)) continue;
      // One more home in a group that was already read only changes the number.
      const read = keys.some((key) => this.known.has(key) && !this.waiting.has(key) && !this.stale(key, hour));
      for (const key of keys) {
        const fresh = !this.known.has(key) || this.stale(key, hour);
        this.known.set(key, hour);
        if (!fresh || this.first || read) continue;
        this.waiting.add(key);
        if (signLevel(pin) === 'now') alarm = true;
      }
    }
    for (const key of hidden) if (this.known.has(key) || this.first) this.known.set(key, hour);
    for (const key of this.waiting) if (!this.byKey.has(key) && !hidden.has(key)) this.waiting.delete(key);
    for (const key of [...this.known.keys()]) if (this.stale(key, hour)) this.known.delete(key);
    this.open = this.open.flatMap((item) => {
      // When the home that gave the group its bubble is fixed, the bubble goes on for the others.
      const key = [item.key, ...keysOf(item.pin)].find((name) => this.byKey.has(name));
      return key ? [{ ...item, key, pin: this.byKey.get(key)! }] : [];
    });
    this.first = false;
    return alarm;
  }

  private stale(key: string, hour: number): boolean {
    const last = this.known.get(key);
    return last !== undefined && hour - last > data.open.againDays * 24;
  }

  /** One look at the clock and the screen. Returns true when the open bubbles changed. */
  step(view: TurnView): boolean {
    const before = this.open.map((item) => `${item.key}${item.by}`).join();
    if (view.tool) this.open = [];
    else {
      const stay: OpenBubble[] = [];
      // The worst keeps its place when two get in each other's way.
      for (const item of [...this.open].sort((a, b) => Number(a.by === 'self') - Number(b.by === 'self') || rank(a.key) - rank(b.key))) {
        if (item.by !== 'hover' && view.running && view.held !== item.key) item.left -= view.ms;
        if (item.left <= 0 || !view.onScreen(item.pin)) continue;
        if (item.by === 'self' && view.held !== item.key && !view.fits(item.pin, stay)) {
          this.waiting.add(item.key);
          continue;
        }
        stay.push(item);
      }
      this.open = stay;
      // Quiet lets only the serious ones speak up.
      if (view.quiet) for (const key of this.waiting) if (this.byKey.has(key) && signLevel(this.byKey.get(key)!) !== 'now') this.waiting.delete(key);
      const most = view.phone ? data.open.mostPhone : data.open.most;
      if (this.waiting.size > 0 && this.count(view.phone) < most) {
        const due = [...new Set([...this.waiting].map((key) => this.byKey.get(key)).filter((pin): pin is SupplyPin => pin !== undefined))];
        due.sort((a, b) => rank(keysOf(a)[0]) - rank(keysOf(b)[0]));
        for (const pin of due) {
          if (this.count(view.phone) >= most) break;
          if (this.isOpen(pin)) this.read(pin);
          else if (view.onScreen(pin) && view.fits(pin, this.open)) this.add(pin, 'self', view.seconds(pin));
        }
      }
    }
    return before !== this.open.map((item) => `${item.key}${item.by}`).join();
  }

  /** On a phone there is room for one bubble, whoever opened it. */
  private count(phone: boolean): number {
    return phone ? this.open.length : this.open.filter((item) => item.by === 'self').length;
  }

  private read(pin: SupplyPin): void {
    for (const key of keysOf(pin)) this.waiting.delete(key);
  }

  private add(pin: SupplyPin, by: OpenedBy, seconds: number): void {
    this.read(pin);
    this.open = [...this.open, { key: keysOf(pin)[0], pin, by, left: seconds * 1000 }];
  }

  /** The same sign after the signs were worked out again. */
  now(pin: SupplyPin): SupplyPin | null {
    return keysOf(pin).map((key) => this.byKey.get(key)).find((item) => item !== undefined) ?? null;
  }

  isOpen(pin: SupplyPin): boolean {
    return this.open.some((item) => keysOf(pin).includes(item.key));
  }

  /** The player asks for the words. Whatever a finger or the mouse opened before makes way. */
  ask(pin: SupplyPin, by: Exclude<OpenedBy, 'self'>, seconds: number, phone: boolean): void {
    const same = this.open.find((item) => keysOf(pin).includes(item.key));
    if (same && !(by === 'show' && same.by !== 'show')) return;
    this.open = phone ? [] : this.open.filter((item) => item.by === 'self' && item !== same);
    this.add(pin, by, seconds);
  }

  close(key?: string): void {
    this.open = key === undefined ? [] : this.open.filter((item) => item.key !== key);
  }

  /** The nearest sign to a tile, of one kind if there is one. */
  near(x: number, z: number, within: number, kind?: SignKind): SupplyPin | null {
    const away = (pin: SupplyPin) => Math.hypot(pin.x - x, pin.z - z);
    const close = this.pins.filter((pin) => pin.keys && away(pin) <= within);
    const pick = (list: SupplyPin[]) => list.reduce<SupplyPin | null>((best, pin) => (!best || away(pin) < away(best) ? pin : best), null);
    return pick(kind ? close.filter((pin) => kindOf(pin.keys![0]) === kind) : close.filter(opensItself)) ?? null;
  }

  /** The serious signs that are out of sight: the nearest of each kind, worst first. */
  away(onScreen: (pin: SupplyPin) => boolean, x: number, z: number, most: number): SupplyPin[] {
    const best = new Map<SignKind, SupplyPin>();
    for (const pin of this.pins) {
      if (signLevel(pin) !== 'now' || !pin.keys?.length || onScreen(pin)) continue;
      const kind = kindOf(pin.keys[0]);
      const old = best.get(kind);
      if (!old || Math.hypot(pin.x - x, pin.z - z) < Math.hypot(old.x - x, old.z - z)) best.set(kind, pin);
    }
    return [...best.values()].sort((a, b) => rank(a.keys![0]) - rank(b.keys![0])).slice(0, most);
  }
}
