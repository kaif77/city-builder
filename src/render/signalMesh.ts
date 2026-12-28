import * as THREE from 'three';
import { laneNet, lightFor, linkPoint, type LaneNet, type LightState, type Link } from '../engine/laneNet';
import { roadType } from '../engine/roads';
import type { TerrainWorld } from '../engine/world';

/**
 * The traffic lights that stand at a signalled junction (junctions.md §6): a post at the kerb beside each stop
 * line, facing the cars that wait there. Our own shapes. Red is on top, amber in the middle and green at the
 * bottom, so the state reads from its place as well as its colour.
 */
const HEIGHT = 5.2;
const LAMP_GAP = 0.72;
const ORDER: LightState[] = ['red', 'amber', 'green'];
const ON: Record<LightState, number> = { red: 0xff3b30, amber: 0xffb02e, green: 0x3ddc68 };
const OFF: Record<LightState, number> = { red: 0x4a1512, amber: 0x4a3410, green: 0x123d1d };

/** Where each light stands, in map metres, and the way it faces. */
export function signalPosts(net: LaneNet): Array<{ link: Link; x: number; z: number; yaw: number }> {
  const posts = [];
  for (const link of net.links.values()) {
    if (link.control !== 'signal' || link.lanes.length === 0) continue;
    const half = ((roadType(link.typeId)?.widthCells ?? 1) * 8) / 2;
    const at = linkPoint(link, link.end + 0.4, half - 0.35);
    // The lamps look back at the traffic coming in.
    posts.push({ link, x: at.x, z: at.z, yaw: Math.atan2(-at.dx, -at.dz) });
  }
  return posts;
}

export class SignalMesh {
  private readonly posts: THREE.InstancedMesh;
  private readonly heads: THREE.InstancedMesh;
  private readonly lamps: THREE.InstancedMesh;
  private net: LaneNet | null = null;
  private lights: Link[] = [];
  private shown = '';

  constructor(private readonly scene: THREE.Scene, shadows: boolean, private readonly capacity = 1200) {
    const dark = new THREE.MeshStandardMaterial({ color: 0x2f3437, roughness: 0.7 });
    this.posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.11, 0.14, HEIGHT, 8).translate(0, HEIGHT / 2, 0), dark, capacity);
    this.heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, LAMP_GAP * 3 + 0.25, 0.45), dark, capacity);
    this.lamps = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.29, 0.29, 0.14, 14).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial(), capacity * 3);
    for (const mesh of [this.posts, this.heads, this.lamps]) {
      mesh.frustumCulled = false;
      mesh.castShadow = shadows && mesh !== this.lamps;
      mesh.count = 0;
      scene.add(mesh);
    }
  }

  /** Put the lights where they belong and show the colours of this moment. True when the picture changed. */
  update(world: TerrainWorld, seconds: number, place: (x: number, z: number, out: THREE.Vector3) => void): boolean {
    const net = laneNet(world);
    if (net !== this.net) this.rebuild(net, place);
    const now = this.lights.map((link) => lightFor(link, seconds)).join();
    if (now === this.shown) return false;
    this.shown = now;
    const color = new THREE.Color();
    this.lights.forEach((link, i) => {
      const state = lightFor(link, seconds);
      ORDER.forEach((lamp, k) => this.lamps.setColorAt(i * 3 + k, color.setHex(state === lamp ? ON[lamp] : OFF[lamp])));
    });
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
    return true;
  }

  private rebuild(net: LaneNet, place: (x: number, z: number, out: THREE.Vector3) => void): void {
    this.net = net;
    this.shown = '-';
    const posts = signalPosts(net).slice(0, this.capacity);
    this.lights = posts.map((post) => post.link);
    const at = new THREE.Vector3();
    const part = new THREE.Vector3();
    const turn = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const matrix = new THREE.Matrix4();
    posts.forEach((post, i) => {
      place(post.x, post.z, at);
      turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, post.yaw);
      this.posts.setMatrixAt(i, matrix.compose(at, turn, one));
      part.set(0, HEIGHT - LAMP_GAP, 0.25).applyQuaternion(turn).add(at);
      this.heads.setMatrixAt(i, matrix.compose(part, turn, one));
      for (let k = 0; k < 3; k += 1) {
        part.set(0, HEIGHT - LAMP_GAP * k, 0.5).applyQuaternion(turn).add(at);
        this.lamps.setMatrixAt(i * 3 + k, matrix.compose(part, turn, one));
      }
    });
    this.posts.count = this.heads.count = posts.length;
    this.lamps.count = posts.length * 3;
    for (const mesh of [this.posts, this.heads, this.lamps]) mesh.instanceMatrix.needsUpdate = true;
  }

  /** What each light shows, for the browser tests. */
  states(seconds: number): Array<{ node: string; edge: string; state: LightState | null }> {
    return this.lights.map((link) => ({ node: link.to.id, edge: link.edgeId, state: lightFor(link, seconds) }));
  }

  dispose(): void {
    for (const mesh of [this.posts, this.heads, this.lamps]) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    }
  }
}
