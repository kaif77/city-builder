import * as THREE from 'three';
import data from '../data/fun.json';
import motion from '../data/motion.json';

/**
 * A little stage for small figures: every shape is a box or a ball drawn with two instanced meshes, laid out
 * afresh each frame. Two draw calls for everything, however many crews, cats and goats are on the map.
 */
export type Shape = 'box' | 'ball';
export interface Bubble {
  text: string;
  x: number;
  y: number;
  z: number;
}
interface Target {
  x: number;
  y: number;
  z: number;
  onClick: () => void;
  /** How far from the point a click still counts, in metres. */
  reach: number;
}

const X = new THREE.Vector3(1, 0, 0);

/** Seconds for a figure that only breathes: they go in small steps, so a quiet city is not drawn again every frame. */
export const resting = (time: number): number => Math.floor(time * data.restSteps) / data.restSteps;

export class Stage {
  private readonly meshes: Record<Shape, THREE.InstancedMesh>;
  private readonly material = new THREE.MeshStandardMaterial({ roughness: 0.85 });
  private readonly count: Record<Shape, number> = { box: 0, ball: 0 };
  private readonly base = new THREE.Matrix4();
  private readonly local = new THREE.Matrix4();
  private readonly step = new THREE.Matrix4();
  private readonly turn = new THREE.Euler();
  private readonly color = new THREE.Color();
  private readonly point = new THREE.Vector3();
  private readonly signs: HTMLDivElement[] = [];
  private targets: Target[] = [];
  private bubbles: Bubble[] = [];
  private floats: Array<Bubble & { good: boolean; t: number }> = [];
  private readonly numbers: HTMLDivElement[] = [];
  /** A sum of everything put down, to see whether anything moved. */
  private mark = 0;
  private drawn = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly mount: HTMLElement,
    shadows: boolean,
  ) {
    const make = (geometry: THREE.BufferGeometry) => {
      const mesh = new THREE.InstancedMesh(geometry, this.material, data.maxShapes);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = shadows;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    this.meshes = { box: make(new THREE.BoxGeometry(1, 1, 1)), ball: make(new THREE.SphereGeometry(0.5, 8, 6)) };
  }

  begin(): void {
    this.count.box = this.count.ball = 0;
    this.mark = 0;
    this.targets = [];
    this.bubbles = [];
    this.floats = [];
  }

  /** Everything put down next stands here, turned to `yaw` (0 looks along +z). `lean` tips it forwards. */
  at(x: number, y: number, z: number, yaw = 0, size = 1, lean = 0): void {
    this.base.makeTranslation(x, y, z);
    this.base.multiply(this.local.makeRotationY(yaw));
    if (lean) this.base.multiply(this.local.makeRotationAxis(X, lean));
    this.base.multiply(this.local.makeScale(size, size, size));
  }

  /** One shape, in metres from where `at` stands. It turns around its own top when `hang` is set, as an arm does. */
  put(shape: Shape, x: number, y: number, z: number, w: number, h: number, d: number, color: number, rx = 0, rz = 0, hang = false, ry = 0): void {
    const at = this.count[shape];
    if (at >= data.maxShapes) return;
    this.local.copy(this.base).multiply(this.step.makeTranslation(x, y, z));
    if (rx || rz || ry) this.local.multiply(this.step.makeRotationFromEuler(this.turn.set(rx, ry, rz)));
    if (hang) this.local.multiply(this.step.makeTranslation(0, -h / 2, 0));
    this.local.multiply(this.step.makeScale(w, h, d));
    const mesh = this.meshes[shape];
    mesh.setMatrixAt(at, this.local);
    mesh.setColorAt(at, this.color.setHex(color));
    this.count[shape] = at + 1;
    for (const value of this.local.elements) this.mark = (Math.imul(this.mark, 31) + Math.round(value * 1000)) | 0;
    this.mark = (Math.imul(this.mark, 31) + color + 1) | 0;
  }

  /** The last figure put down can be clicked, `height` metres above the ground. */
  clickable(x: number, y: number, z: number, onClick: () => void, reach = data.clickMeters): void {
    this.targets.push({ x, y, z, onClick, reach });
  }

  say(bubble: Bubble): void {
    if (this.bubbles.length < data.bubble.most) this.bubbles.push(bubble);
  }

  /** A number that floats up from a place and fades: `t` runs from 0 to 1. */
  float(item: Bubble & { good: boolean }, t: number): void {
    this.floats.push({ ...item, t });
  }

  /** Hand the shapes to the graphics card and place the bubbles. True when a shape moved, came or went. */
  end(camera: THREE.Camera, width: number, height: number): boolean {
    const changed = this.mark !== this.drawn;
    this.drawn = this.mark;
    for (const shape of ['box', 'ball'] as const) {
      const mesh = this.meshes[shape];
      mesh.count = this.count[shape];
      if (mesh.count === 0 || !changed) continue;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    for (let i = 0; i < Math.max(this.signs.length, this.bubbles.length); i += 1) {
      const bubble = this.bubbles[i];
      if (!this.signs[i]) {
        const sign = document.createElement('div');
        sign.className = 'fun-bubble';
        sign.setAttribute('role', 'status');
        this.mount.appendChild(sign);
        this.signs[i] = sign;
      }
      const sign = this.signs[i];
      const spot = bubble ? this.onScreen(bubble, camera, width, height) : null;
      sign.hidden = !spot;
      if (!spot || !bubble) continue;
      if (sign.textContent !== bubble.text) sign.textContent = bubble.text;
      const half = Math.min(120, width / 2 - 8);
      sign.style.transform = `translate(${Math.round(Math.min(width - half - 8, Math.max(half + 8, spot.x)))}px, ${Math.round(spot.y)}px) translate(-50%, -100%)`;
    }
    for (let i = 0; i < Math.max(this.numbers.length, this.floats.length); i += 1) {
      const item = this.floats[i];
      if (!this.numbers[i]) {
        this.numbers[i] = document.createElement('div');
        // The top bar says the same to a screen reader.
        this.numbers[i].setAttribute('aria-hidden', 'true');
        this.mount.appendChild(this.numbers[i]);
      }
      const sign = this.numbers[i];
      const spot = item ? this.onScreen(item, camera, width, height) : null;
      sign.hidden = !spot;
      if (!spot || !item) continue;
      sign.className = `fun-float ${item.good ? 'good' : 'cost'}`;
      if (sign.textContent !== item.text) sign.textContent = item.text;
      sign.style.opacity = String(Math.min(1, 3 * (1 - item.t)));
      sign.style.transform = `translate(${Math.round(spot.x)}px, ${Math.round(spot.y - motion.life.float.risePixels * item.t)}px) translate(-50%, -100%)`;
    }
    return changed;
  }

  private onScreen(at: { x: number; y: number; z: number }, camera: THREE.Camera, width: number, height: number): { x: number; y: number } | null {
    this.point.set(at.x, at.y, at.z).project(camera);
    if (this.point.z > 1 || Math.abs(this.point.x) > 1 || Math.abs(this.point.y) > 1) return null;
    return { x: ((this.point.x + 1) / 2) * width, y: ((1 - this.point.y) / 2) * height };
  }

  /** The figure under this point of the screen, nearest first. */
  click(x: number, y: number, camera: THREE.Camera, width: number, height: number): boolean {
    let best: Target | null = null;
    let near = Infinity;
    for (const target of this.targets) {
      const spot = this.onScreen(target, camera, width, height);
      // Seen from far a figure is small, and must not take the click meant for the building behind it.
      const top = this.onScreen({ ...target, y: target.y + target.reach }, camera, width, height);
      if (!spot || !top) continue;
      const reach = Math.min((data.clickPixels * target.reach) / data.clickMeters, Math.abs(spot.y - top.y));
      const away = Math.hypot(spot.x - x, spot.y - y);
      if (away < near && away <= reach) {
        near = away;
        best = target;
      }
    }
    best?.onClick();
    return best !== null;
  }

  /** Where the figures are on the screen (browser tests). */
  spots(camera: THREE.Camera, width: number, height: number): Array<{ x: number; y: number }> {
    return this.targets.flatMap((target) => this.onScreen(target, camera, width, height) ?? []);
  }
  owns(mesh: THREE.Object3D): boolean {
    return mesh === this.meshes.box || mesh === this.meshes.ball;
  }
  shapes(): number {
    return this.count.box + this.count.ball;
  }

  dispose(): void {
    for (const mesh of Object.values(this.meshes)) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.dispose();
    }
    this.material.dispose();
    for (const sign of [...this.signs, ...this.numbers]) sign.remove();
  }
}
