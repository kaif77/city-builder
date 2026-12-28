import * as THREE from 'three';
import motion from '../data/motion.json';

/**
 * The glow that runs out from a new school, clinic or park (improvement plan E6). It covers exactly the
 * cells the building reaches, and lights each one at its own distance, so along a street it follows the
 * street. With Reduced motion the whole area shows at once, still, and then goes away.
 */
export interface ReachCell {
  x: number;
  z: number;
  /** Metres from the building, the way its coverage measures them. */
  meters: number;
}

/** Two triangles a cell; `corner` gives the scene position of a map corner. */
export function reachQuads(cells: readonly ReachCell[], corner: (x: number, z: number) => readonly [number, number, number]) {
  const positions = new Float32Array(cells.length * 12);
  const meters = new Float32Array(cells.length * 4);
  const indices = new Uint32Array(cells.length * 6);
  const inset = 0;
  cells.forEach((cell, i) => {
    [[inset, inset], [1 - inset, inset], [1 - inset, 1 - inset], [inset, 1 - inset]].forEach(([dx, dz], k) => {
      positions.set(corner(cell.x + dx, cell.z + dz), (i * 4 + k) * 3);
      meters[i * 4 + k] = cell.meters;
    });
    indices.set([0, 2, 1, 0, 3, 2].map((k) => i * 4 + k), i * 6);
  });
  return { positions, meters, indices };
}

export class ReachRing {
  private readonly material: THREE.ShaderMaterial;
  private readonly mesh: THREE.Mesh;
  private from = -1;

  constructor(private readonly scene: THREE.Scene) {
    this.material = new THREE.ShaderMaterial({
      uniforms: { uFront: { value: 0 }, uFade: { value: 0 }, uColor: { value: new THREE.Color(motion.reach.color) } },
      vertexShader: `
        attribute float aMeters;
        varying float vMeters;
        void main() {
          vMeters = aMeters;
          // The same spot on screen, a few metres nearer: a road that rides above the ground must not hide it.
          vec3 seen = (modelViewMatrix * vec4(position, 1.0)).xyz;
          seen *= max(0.5, 1.0 - ${motion.reach.nearerMeters.toFixed(1)} / length(seen));
          gl_Position = projectionMatrix * vec4(seen, 1.0);
        }`,
      fragmentShader: `
        uniform float uFront;
        uniform float uFade;
        uniform vec3 uColor;
        varying float vMeters;
        void main() {
          float behind = uFront - vMeters;
          if (behind < 0.0) discard;
          float crest = exp(-behind / ${motion.reach.crestMeters.toFixed(1)});
          gl_FragColor = vec4(mix(uColor, vec3(1.0), crest * 0.6), (0.62 + 0.3 * crest) * uFade);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.material);
    this.mesh.visible = false;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  private farthest = 0;

  show(cells: readonly ReachCell[], corner: (x: number, z: number) => readonly [number, number, number], now: number): void {
    this.mesh.geometry.dispose();
    const { positions, meters, indices } = reachQuads(cells, corner);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aMeters', new THREE.BufferAttribute(meters, 1));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    this.mesh.geometry = geometry;
    this.farthest = cells.reduce((most, cell) => Math.max(most, cell.meters), 0);
    this.from = cells.length > 0 ? now : -1;
  }

  /** `now` in seconds. Returns true while it is on screen. */
  update(now: number, still: boolean): boolean {
    if (this.from < 0) return false;
    const { spreadSeconds, holdSeconds, fadeSeconds } = motion.reach;
    const age = now - this.from;
    if (age > spreadSeconds + holdSeconds + fadeSeconds) {
      this.from = -1;
      this.mesh.visible = false;
      return true;
    }
    this.mesh.visible = true;
    const t = Math.min(1, age / spreadSeconds);
    this.material.uniforms.uFront.value = still ? 1e6 : 1 + (this.farthest + motion.reach.crestMeters * 3) * (1 - (1 - t) * (1 - t));
    this.material.uniforms.uFade.value = still ? 0.8 : Math.min(1, (spreadSeconds + holdSeconds + fadeSeconds - age) / fadeSeconds);
    return true;
  }

  visible(): boolean {
    return this.mesh.visible;
  }

  dispose(): void {
    this.scene.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
