// Developer preview sheet for the code-built building models (not part of the game).
// Open /model-preview.html on the dev server. Add ?only=<id>[,<id>...] to show some models.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { americanModels } from '../models/american';
import { buildLods, groundSize, hasNightGlow, setNight, triangleCount } from '../models/kit';
import manifest from '../data/americanModels.json';
import { checkModel, type ModelStats } from './modelFit';

type Entry = (typeof manifest.models)[number];

interface Loaded {
  entry: Entry;
  object: THREE.Object3D;
  lod: THREE.LOD | null;
  variants: THREE.Object3D[];
  stats: ModelStats;
  built: boolean;
}

const CELL = manifest.cellMeters;
const VIEW_W = 480;
const VIEW_H = 360;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(VIEW_W, VIEW_H);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
const environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

function materialsOf(object: THREE.Object3D): THREE.MeshStandardMaterial[] {
  const list: THREE.MeshStandardMaterial[] = [];
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) list.push(m as THREE.MeshStandardMaterial);
  });
  return list;
}

/** Grey box shown for a listed model that has no builder yet. */
function standIn(entry: Entry): THREE.Object3D {
  const group = new THREE.Group();
  const w = entry.footprint.w * CELL * 0.7;
  const d = entry.footprint.d * CELL * 0.7;
  const h = Math.max(1, entry.floors) * 3.2;
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color: '#c9c4ba' }));
  body.position.y = h / 2;
  group.add(body);
  return group;
}

function prepare(object: THREE.Object3D): void {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  });
}

function load(entry: Entry): Loaded {
  const def = americanModels[entry.id];
  const object = def ? def.build(0) : standIn(entry);
  prepare(object);
  const lod = def ? buildLods(object, manifest.lodDistances) : null;
  const variants: THREE.Object3D[] = [];
  if (def) {
    for (let v = 0; v < def.variants; v += 1) {
      const copy = def.build(v);
      prepare(copy);
      variants.push(copy);
    }
  }
  const overhang = (entry as { overhang?: string[] }).overhang ?? [];
  const size = overhang.length ? groundSize(object, overhang) : new THREE.Box3().setFromObject(object, true).getSize(new THREE.Vector3());
  const mats = materialsOf(object);
  return {
    entry,
    object,
    lod,
    variants,
    built: Boolean(def),
    stats: {
      triangles: triangleCount(object),
      size: { x: size.x, y: size.y, z: size.z },
      textured: mats.some((m) => Boolean(m.map)),
      emissive: hasNightGlow(object) || mats.some((m) => Boolean(m.emissiveMap)),
      meshes: mats.length,
      category: entry.category,
      lodTriangles: lod ? lod.levels.map((level) => triangleCount(level.object)) : [],
      variants: def?.variants ?? 0,
    },
  };
}

function makeScene(night: boolean): THREE.Scene {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(night ? '#1b2333' : '#c6dff0');
  scene.environment = environment;
  scene.environmentIntensity = night ? 0.08 : 0.45;
  scene.add(new THREE.HemisphereLight(night ? '#3a4a70' : '#ffffff', night ? '#10141c' : '#8cb862', night ? 0.35 : 1.1));
  const sun = new THREE.DirectionalLight(night ? '#8fa6d8' : '#fff1d6', night ? 0.25 : 2.2);
  sun.position.set(30, 60, 20);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const s = 60;
  Object.assign(sun.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 260 });
  scene.add(sun);
  return scene;
}

function addLot(scene: THREE.Scene, entry: Entry, x: number, z = 0): void {
  const lotW = entry.footprint.w * CELL;
  const lotD = entry.footprint.d * CELL;
  const lot = new THREE.Mesh(new THREE.BoxGeometry(lotW, 0.2, lotD), new THREE.MeshStandardMaterial({ color: '#8cb862' }));
  lot.position.set(x, -0.1, z);
  lot.receiveShadow = true;
  scene.add(lot);
  const road = new THREE.Mesh(
    new THREE.BoxGeometry(lotW, 0.1, CELL * 0.75),
    new THREE.MeshStandardMaterial({ color: '#5d5f63' }),
  );
  road.position.set(x, -0.05, z + lotD / 2 + CELL * 0.375);
  road.receiveShadow = true;
  scene.add(road);
}

function shoot(scene: THREE.Scene, target: THREE.Vector3, radius: number, pitchDeg: number, distMul: number): string {
  const camera = new THREE.PerspectiveCamera(35, VIEW_W / VIEW_H, 0.1, 3000);
  const pitch = THREE.MathUtils.degToRad(pitchDeg);
  const yaw = THREE.MathUtils.degToRad(35);
  const dist = (radius / Math.tan(THREE.MathUtils.degToRad(17.5))) * distMul;
  camera.position.set(
    target.x + dist * Math.cos(pitch) * Math.sin(yaw),
    target.y + dist * Math.sin(pitch),
    target.z + dist * Math.cos(pitch) * Math.cos(yaw),
  );
  camera.lookAt(target);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}

function single(entry: Entry, object: THREE.Object3D, night: boolean, pitch: number, distMul: number): string {
  const scene = makeScene(night);
  addLot(scene, entry, 0);
  const copy = object.clone(true);
  setNight(copy, night);
  scene.add(copy);
  const sphere = new THREE.Box3().setFromObject(copy).getBoundingSphere(new THREE.Sphere());
  return shoot(scene, sphere.center.clone(), sphere.radius, pitch, distMul);
}

function views(item: Loaded): { label: string; src: string }[] {
  const out = [
    { label: 'Game angle, day', src: single(item.entry, item.object, false, 42, 1.25) },
    { label: 'Game angle, night', src: single(item.entry, item.object, true, 42, 1.25) },
    { label: 'Close up', src: single(item.entry, item.object, false, 18, 1.0) },
    { label: 'Far zoom', src: single(item.entry, item.object, false, 50, 4) },
  ];
  if (item.lod) {
    const levels = item.lod.levels;
    out.push({ label: 'Middle detail', src: single(item.entry, levels[1].object, false, 42, 1.25) });
    out.push({ label: 'Far detail', src: single(item.entry, levels[2].object, false, 42, 1.25) });
  }
  item.variants.slice(1).forEach((variant, i) => {
    out.push({ label: `Colour: ${item.entry.variants[i + 1] ?? `version ${i + 2}`}`, src: single(item.entry, variant, false, 42, 1.25) });
  });
  return out;
}

function streetView(items: Loaded[]): string {
  const scene = makeScene(false);
  let x = 0;
  for (const item of items) {
    const lotW = item.entry.footprint.w * CELL;
    x += lotW / 2;
    const z = -(item.entry.footprint.d * CELL) / 2;
    addLot(scene, item.entry, x, z);
    const copy = item.object.clone(true);
    setNight(copy, false);
    copy.position.set(x, 0, z);
    scene.add(copy);
    x += lotW / 2;
  }
  const sphere = new THREE.Box3().setFromObject(scene).getBoundingSphere(new THREE.Sphere());
  renderer.setSize(VIEW_W * 2, VIEW_H);
  const camera = new THREE.PerspectiveCamera(30, 2 * (VIEW_W / VIEW_H), 0.1, 3000);
  camera.position.set(sphere.center.x + 8, sphere.radius * 1.0, sphere.center.z + sphere.radius * 2.3);
  camera.lookAt(sphere.center);
  renderer.render(scene, camera);
  const src = renderer.domElement.toDataURL('image/png');
  renderer.setSize(VIEW_W, VIEW_H);
  return src;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch);
}

function main(): void {
  const sheet = document.getElementById('sheet');
  if (!sheet) return;
  const only = new URLSearchParams(location.search).get('only')?.split(',').filter(Boolean) ?? [];
  const entries = manifest.models.filter((entry) => only.length === 0 || only.includes(entry.id));
  const items = entries.map(load);
  const parts: string[] = [];
  for (const item of items) {
    const checks = checkModel(item.stats, item.entry.footprint, CELL, item.entry.triangleBudget);
    const status = item.entry.approved ? `approved ${item.entry.approved}` : 'waiting for owner review';
    parts.push(`
      <section class="model" data-testid="model-${item.entry.id}" data-built="${item.built}">
        <h2>${escapeHtml(item.entry.name)}</h2>
        <div class="tag">${item.entry.category} · ${item.entry.footprint.w}×${item.entry.footprint.d} cells · height ${item.stats.size.y.toFixed(1)} m ·
          ${item.built ? 'built in code by the agent' : '<span class="stand-in">stand-in box: not built yet</span>'} · ${status}</div>
        <div class="views">${views(item)
          .map((view) => `<figure><img alt="${escapeHtml(view.label)}" src="${view.src}"><figcaption>${escapeHtml(view.label)}</figcaption></figure>`)
          .join('')}</div>
        <table>${checks
          .map((check) => `<tr data-check="${check.id}"><td class="${check.pass ? 'pass' : 'fail'}">${check.pass ? '✓' : '✗'}</td><td>${check.label}</td><td>${escapeHtml(check.detail)}</td></tr>`)
          .join('')}</table>
      </section>`);
  }
  if (items.length > 1) {
    parts.push(`<section class="model street"><h2>Street view</h2><img alt="All models on one street" src="${streetView(items)}"></section>`);
  }
  sheet.innerHTML = parts.join('');
  sheet.dataset.ready = 'true';
}

try {
  main();
} catch (error) {
  console.error(error);
  const sheet = document.getElementById('sheet');
  if (sheet) sheet.textContent = 'The preview sheet could not load. See the console.';
}
