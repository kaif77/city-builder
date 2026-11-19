// Developer tool: bake the game's own service art into card thumbnails (not part of the game).
// Open /service-thumb-gen.html on the dev server. scripts/gen-thumbs.mjs reads the PNGs from here.
import * as THREE from 'three';
import { SERVICE_CARDS, type ServiceRecord } from '../engine/services';
import type { TerrainWorld } from '../engine/world';
import landmarkData from '../data/landmarks.json';
import { buildLandmarkMesh } from '../render/landmarkMesh';
import { buildServiceMesh } from '../render/serviceMesh';
import type { MeshData } from '../render/terrainMesh';

const WIDTH = 240;
const HEIGHT = 180;
const CELL_METERS = 8;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(WIDTH, HEIGHT);
renderer.outputColorSpace = THREE.SRGBColorSpace;

function toGeometry(data: MeshData): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
  geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
  return geometry;
}

function shoot(card: { id: string; w: number; d: number; serviceId?: string }, landmark = false): string {
  const record = {
    id: card.id,
    cardId: card.id,
    serviceId: card.serviceId,
    x0: 0,
    z0: 0,
    x1: card.w - 1,
    z1: card.d - 1,
    daysLeft: 0,
    builtDay: 0,
    paid: 0,
    switchedOff: false,
    equipLevel: 0,
  } as ServiceRecord;
  const world = {
    size: 1,
    cellMeters: CELL_METERS,
    services: [record],
    cellHeight: () => 0,
  } as unknown as TerrainWorld;
  const landmarkWorld = {
    size: 1,
    cellMeters: CELL_METERS,
    landmarks: [{ id: card.id, cardId: card.id, x0: 0, z0: 0, x1: card.w - 1, z1: card.d - 1, builtDay: 0, paid: 0 }],
    cellHeight: () => 0,
  } as unknown as TerrainWorld;
  const geometry = toGeometry(landmark ? buildLandmarkMesh(landmarkWorld) : buildServiceMesh(world));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#c6dff0');
  scene.add(new THREE.HemisphereLight('#ffffff', '#8cb862', 1.4));
  const sun = new THREE.DirectionalLight('#fff1d6', 2.0);
  sun.position.set(30, 60, 20);
  scene.add(sun);
  const plant = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  scene.add(plant);

  const sphere = new THREE.Box3().setFromObject(plant).getBoundingSphere(new THREE.Sphere());
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(card.w * CELL_METERS + CELL_METERS, card.d * CELL_METERS + CELL_METERS),
    new THREE.MeshStandardMaterial({ color: '#8cb862', roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(sphere.center.x, -0.08, sphere.center.z);
  scene.add(ground);

  const target = sphere.center.clone();
  const camera = new THREE.PerspectiveCamera(34, WIDTH / HEIGHT, 0.1, 800);
  const radius = Math.max(sphere.radius, 8);
  const distance = (radius / Math.tan(THREE.MathUtils.degToRad(17))) * 1.3;
  const pitch = THREE.MathUtils.degToRad(38);
  const yaw = THREE.MathUtils.degToRad(35);
  camera.position.set(
    target.x + distance * Math.cos(pitch) * Math.sin(yaw),
    target.y + distance * Math.sin(pitch),
    target.z + distance * Math.cos(pitch) * Math.cos(yaw),
  );
  camera.lookAt(target);
  renderer.render(scene, camera);
  const src = renderer.domElement.toDataURL('image/png');
  geometry.dispose();
  ground.geometry.dispose();
  return src;
}

function main(): void {
  const out: Record<string, string> = {};
  for (const card of SERVICE_CARDS) out[card.id] = shoot(card);
  // Landmark ids never clash with service ids except `stadium`, whose service thumbnail is kept.
  for (const card of landmarkData.cards) if (!(card.id in out)) out[card.id] = shoot(card, true);
  (window as unknown as { __serviceThumbs: Record<string, string> }).__serviceThumbs = out;
  const sheet = document.getElementById('sheet');
  if (sheet) sheet.dataset.ready = 'true';
}

try {
  main();
} catch (error) {
  console.error(error);
  const sheet = document.getElementById('sheet');
  if (sheet) sheet.textContent = 'The service thumbnails could not be made. See the console.';
}
