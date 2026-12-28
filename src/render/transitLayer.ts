import * as THREE from 'three';
import { lineRoute, transitState, type BusLine } from '../engine/transit';
import type { TerrainWorld } from '../engine/world';

/**
 * Bus stops and lines on the map while the Transport panel is open (play-test 53, 103): every stop has a sign
 * that keeps its size on the screen, the stops of the line being made carry their order, and the way the buses
 * drive is drawn on the road.
 */
export interface TransitView {
  /** Stops picked for the new line, in order. */
  draft: readonly string[];
}

const DRAFT_COLOUR = '#ffc83d';
const SIZE = 96;

function signTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = label ? '#ffc83d' : '#2f6fb5';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(48, 94);
    ctx.lineTo(48, 70);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(10, 6, 76, 66, 16);
    ctx.fill();
    ctx.stroke();
    if (label) {
      ctx.fillStyle = '#23303a';
      ctx.font = '700 46px system-ui, -apple-system, Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 48, 41);
    } else {
      // A plain bus from the side: body, windows, wheels.
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.roundRect(22, 22, 52, 30, 6);
      ctx.fill();
      ctx.fillStyle = '#2f6fb5';
      for (const x of [28, 43, 58]) ctx.fillRect(x, 28, 11, 10);
      ctx.fillStyle = '#ffffff';
      for (const x of [34, 62]) {
        ctx.beginPath();
        ctx.arc(x, 55, 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export interface TransitPicture {
  signs: { x: number; z: number; label: string }[];
  routes: { cells: number[]; colour: string; draft: boolean }[];
}

/** What to draw, apart from how: the order numbers and the roads each line drives. */
export function transitPicture(world: TerrainWorld, view: TransitView): TransitPicture {
  const { stops, lines } = transitState(world);
  const signs = stops.map((stop) => {
    const order = view.draft.indexOf(stop.id);
    return { x: (stop.cell % world.size) + 0.5, z: Math.floor(stop.cell / world.size) + 0.5, label: order < 0 ? '' : String(order + 1) };
  });
  const routes: TransitPicture['routes'] = [];
  for (const line of lines) {
    const route = lineRoute(world, line);
    if (route) routes.push({ cells: route.cells, colour: line.color, draft: false });
  }
  if (view.draft.length >= 2) {
    const draft: BusLine = { id: 'draft', mode: 'bus', stops: [...view.draft], vehicles: 1, color: DRAFT_COLOUR, fare: 0, paused: false, builtDay: 0 };
    const route = lineRoute(world, draft);
    if (route) routes.push({ cells: route.cells, colour: DRAFT_COLOUR, draft: true });
  }
  return { signs, routes };
}

export class TransitLayer {
  readonly group = new THREE.Group();
  private readonly textures = new Map<string, THREE.SpriteMaterial>();
  private readonly routes = new THREE.Group();
  private readonly signs = new THREE.Group();

  constructor() {
    this.group.add(this.routes, this.signs);
  }

  private material(label: string): THREE.SpriteMaterial {
    let material = this.textures.get(label);
    if (!material) {
      material = new THREE.SpriteMaterial({ map: signTexture(label), transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false });
      this.textures.set(label, material);
    }
    return material;
  }

  private clearRoutes(): void {
    for (const item of [...this.routes.children] as THREE.Mesh[]) {
      item.geometry.dispose();
      (item.material as THREE.Material).dispose();
      this.routes.remove(item);
    }
  }

  set(world: TerrainWorld, view: TransitView | null): void {
    this.clearRoutes();
    this.signs.clear();
    this.group.visible = view !== null;
    if (!view) return;
    const half = (world.size * world.cellMeters) / 2;
    const at = (x: number, z: number, lift: number) =>
      new THREE.Vector3(x * world.cellMeters - half, world.cellHeight(Math.floor(x), Math.floor(z)) + lift, z * world.cellMeters - half);
    const picture = transitPicture(world, view);
    picture.routes.forEach((route, index) => {
      // Lines that share a street lie side by side.
      const shift = route.draft ? 0 : ((index % 5) - 2) * 1.6;
      const width = route.draft ? 4 : 2.6;
      const points = route.cells.map((cell) => at((cell % world.size) + 0.5, Math.floor(cell / world.size) + 0.5, 1.2));
      const position: number[] = [];
      for (let i = 0; i + 1 < points.length; i += 1) {
        const a = points[i];
        const b = points[i + 1];
        const long = Math.hypot(b.x - a.x, b.z - a.z) || 1;
        const nx = -(b.z - a.z) / long;
        const nz = (b.x - a.x) / long;
        const side = (p: THREE.Vector3, by: number) => [p.x + nx * by, p.y, p.z + nz * by];
        const quad = [side(a, shift - width), side(b, shift - width), side(b, shift + width), side(a, shift + width)];
        position.push(...quad[0], ...quad[2], ...quad[1], ...quad[0], ...quad[3], ...quad[2]);
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
      const mesh = new THREE.Mesh(
        geometry,
        new THREE.MeshBasicMaterial({ color: route.colour, transparent: true, opacity: 0.85, depthTest: false, depthWrite: false, side: THREE.DoubleSide }),
      );
      mesh.renderOrder = route.draft ? 16 : 15;
      this.routes.add(mesh);
    });
    for (const sign of picture.signs) {
      const sprite = new THREE.Sprite(this.material(sign.label));
      sprite.center.set(0.5, 0);
      sprite.scale.set(0.036, 0.036, 1);
      sprite.position.copy(at(sign.x, sign.z, 1));
      sprite.renderOrder = sign.label ? 18 : 17;
      this.signs.add(sprite);
    }
  }

  dispose(): void {
    this.clearRoutes();
    for (const material of this.textures.values()) {
      material.map?.dispose();
      material.dispose();
    }
  }
}
