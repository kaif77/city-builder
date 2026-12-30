import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import balance from '../data/balance.json';
import motionRules from '../data/motion.json';
import type { ClockState } from '../engine/clock';
import type { PreviewResult, TileCoord } from '../engine/preview';
import { isRoadTool } from '../engine/roads';
import { isTerrainTool } from '../engine/terrainTools';
import type { TerrainWorld } from '../engine/world';
import { CAMERA_LIMITS, capGlide, clampTarget, clampTilt, clampZoom } from './camera';
import { previewFrame } from './previewFrame';
import { GRAPHICS_PLANS, detectQuality, resolvePreset, type QualityPreset } from './quality';
import { PARTICLE_BOX, particleField, weatherLook, type PrecipitationKind } from './weatherLook';
import { weatherEffectsOf, weatherOf, type WeatherId } from '../engine/weather';
import { emptyMotion } from './buildingModels';
import { CityMotion, type FootprintBox } from './cityMotion';
import { CrowdMesh } from './crowdMesh';
import type { Fun, FunHost, createFun } from '../fun';
import type { SignLayer } from '../signs';
import { SignalMesh } from './signalMesh';
import { ReachRing, type ReachCell } from './reachRing';
import { buildRoadMesh } from './roadMesh';
import { buildZoneMesh } from './zoneMesh';
import { buildDistrictMesh } from './districtMesh';
import { buildLotMesh } from './lotMesh';
import { buildBuildingMesh, darkBuildings, siteStageSignature } from './buildingMesh';
import { CityModels, drawnHeight, type ModelItem } from './cityModels';
import { buildFireMesh } from './fireMesh';
import { buildUtilityMesh, utilitySiteSignature } from './utilityMesh';
import { TransitLayer, type TransitView } from './transitLayer';
import { SupplyPinLayer, fliesCloser, pinCell, supplyPins } from './supplyPins';
import { sitePins, sitePinsKey } from './sitePins';
import { buildServiceMesh } from './serviceMesh';
import { buildDecorMesh } from './decorMesh';
import {
  bodyGeometry,
  easeAngle,
  glassGeometry,
  lightsGeometry,
  shapeOf,
  trimGeometry,
  wheelGeometry,
  type VehicleShape,
} from './vehicleMesh';
import {
  EXPLORE,
  WALK,
  buildWalkCollider,
  carCamera,
  createCar,
  createWalker,
  emptyInput,
  groundY as exploreGroundY,
  resetCar,
  speedometerKph,
  carDef,
  topSpeedMs,
  stepAmbient,
  stepCar,
  stepWalker,
  toggleCarCamera,
  walkCamera,
  yieldsToPlayer,
  type AmbientWalker,
  type CameraPose,
  type CarState,
  type ExploreCommand,
  type ExploreConfig,
  type ExploreEvent,
  type ExploreInput,
  type ExploreStatus,
  type WalkCollider,
  type WalkerState,
} from '../engine/explore';
import { buildCharacter, buildPlayerCar, type Character, type PlayerCar } from './exploreMesh';
import { buildSurfaceMesh } from './surfaceMesh';
import { buildLandmarkMesh } from './landmarkMesh';
import { districtLabels, labelsVisibleAt } from './districtLabels';
import { buildLayerMesh } from './layerMesh';
import { emptyGlow, glowStrength, toGlowMesh, type GlowMeshData } from './nightLights';
import { overlayColors, type ColorMode } from './colorBlind';
import { cameraAxes } from '../ui/hotkeys';
import { layerView, type LayerId } from '../engine/layers';
import { junctionAtCell, nodeCell } from '../engine/trafficControl';
import {
  VEHICLE_RULES,
  createVehicleSim,
  stepVehicles,
  vehiclePoses,
  vehicleTotals,
} from '../engine/vehicles';
import { POWER_LINE_TOOL, POWER_PLACE_TOOL, solveUtilities } from '../engine/utilities';
import { lotsOf } from '../engine/lots';
import { PLACE_TOOL } from '../engine/placed';
import { PARK_AREA_TOOL } from '../engine/parks';
import { SURFACE_TOOL } from '../engine/surfaces';
import { DISTRICT_TOOL } from '../engine/districts';
import { isZoneTool } from '../engine/zones';
import {
  buildChunkMesh,
  buildFootprintMesh,
  buildSkirtMesh,
  buildWaterMesh,
  rayHitTerrain,
  type MeshData,
} from './terrainMesh';

/** Body colours for private cars (red, teal, mustard, white, silver, green, orange, navy). */
const CAR_PALETTE = [0xc8453b, 0x2f8f8a, 0xd9a93a, 0xeeeeea, 0xaab4bd, 0x4f9a56, 0xe07b39, 0x3d5fa0];
const PRIVATE_KINDS = new Set(['sedan', 'hatchback', 'suv', 'sports', 'van']);
const CABIN_GLASS = 0x7f9fb3;
const NEUTRAL = 0x8a8f96;

/** A tiny seeded generator for the people strolling in walk mode (decoration, never the simulation's). */
function makeRandomForScene(seed: number): () => number {
  let state = (seed * 2654435761) >>> 0 || 1;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface StrokeModifiers {
  shift: boolean;
  alt: boolean;
  ctrl: boolean;
}

export interface SceneHandlers {
  getPreview: (tool: string, tile: TileCoord | null) => PreviewResult;
  onPreview: (result: PreviewResult | null, x: number, y: number) => void;
  onTileClick: (tile: TileCoord, mods: StrokeModifiers) => void;
  onStrokeStart: (tile: TileCoord, mods: StrokeModifiers) => boolean;
  onStrokeTick: (tile: TileCoord, dt: number, mods: StrokeModifiers) => void;
  onStrokeEnd: (tile: TileCoord | null) => void;
  /** The stroke was dropped (right-click, or released over a panel): build nothing. */
  /** `overPanel`: the player let go over a panel, so nothing was done. */
  onStrokeAbort: (overPanel?: boolean) => void;
  onCancel: () => void;
  onBrushWheel: (kind: 'size' | 'strength', direction: 1 | -1) => void;
}

interface Props extends SceneHandlers {
  world: TerrainWorld;
  revision: number;
  armedTool: string | null;
  clock: ClockState;
  /** The player's graphics preset (Settings → Graphics); a `?quality=` flag still overrides it. */
  preset: QualityPreset;
  /** Seasons & weather (`seasons-weather.md` §6): what the sky does in the 3D view. */
  weather?: WeatherId;
  elevation: boolean;
  homeSignal: number;
  /** Goes up when the guide's "Show me" asks the map to show how it moves, turns and zooms. */
  demoSignal?: number;
  /** Which map layer is open (Phase 4), or null for none. */
  layerId: LayerId | null;
  /** Settings → Interface: the colour-blind palette for overlays, zones and the preview. */
  colorMode?: ColorMode;
  /** Draw the district overlay (Phase 13): on while the Districts panel or brush is in use. */
  showDistricts?: boolean;
  /** Draw the district name labels (Phase 13B): the Layers panel's switch, from the medium zoom. */
  showDistrictLabels?: boolean;
  /** Midnight is being worked out: what the city looks like is drawn when it is done. */
  nightBusy?: boolean;
  /** Goes up when something other than the pointer changed the preview (Shift, the road shape, an Esc step). */
  previewSignal?: number;
  /** Fly the camera somewhere (P-6.5: the Show button on a fire alert). */
  focus?: { x: number; z: number; zoom: number; signal: number; lift?: number; side?: number };
  /** Photo mode is open. */
  photo?: boolean;
  /** The pins over buildings that lack a utility; off in photo mode. */
  supplyPins?: boolean;
  /** The words over the signs, once that part has been loaded (building-signs.md). */
  signs?: SignLayer | null;
  /** Bus stops and lines on the map; null while the Transport panel is closed. */
  transit?: TransitView | null;
  /** A service was just built: the cells it reaches light up once (a new object each time). */
  reachFlash?: { cells: ReachCell[] } | null;
  /** The camera distance, sent a few times a second so the ambience can fade with zoom (audio.md §2). */
  onZoom?: (zoom: number) => void;
  /** The player moved, turned or zoomed the map by hand, or watched Show me do it; never a glide or a flight. */
  onLook?: () => void;
  /** Photo mode (photo-mode.md §2): a 1/0.5/0.25/0.1 multiplier on the camera's pan and rotate speed. */
  cameraScale?: number;
  /** Accessibility §2: reduced motion steps the camera instead of gliding it. */
  reducedMotion?: boolean;
  /** Photo mode's capture (photo-mode.md §12): draw the frame now and hand back the canvas to copy. */
  captureRef?: { current: (() => HTMLCanvasElement | null) | null };
  /** Walk or drive mode (walk-mode.md, drive-mode.md): a session to run, or null for the normal view. */
  explore?: ExploreConfig | null;
  /** The touch controls' stick and pedals; the scene adds the keyboard and the mouse look to it. */
  exploreInput?: { current: ExploreInput };
  /** A button press (reset, change view) waiting for the next frame. */
  exploreCommand?: { current: ExploreCommand | null };
  /** Reported about six times a second while exploring. */
  onExploreStatus?: (status: ExploreStatus) => void;
  /** Footsteps and the engine (walk-mode.md §6, drive-mode.md §6): the sound to play, by name. */
  onExploreSound?: (name: 'stepRoad' | 'stepGrass' | 'engineLow' | 'engineMid' | 'engineHigh') => void;
  /** The fun layer, once it has been loaded. */
  fun?: { create: typeof createFun; host: FunHost } | null;
  /** A number to float up over a tile (life-animations.md): money spent or earned there. */
  floatRef?: { current: ((text: string, good: boolean, x: number, z: number) => void) | null };
  /** The tile under the pointer, or null when it is off the map or over a panel (F3 over a street). */
  pickCellRef?: { current: (() => TileCoord | null) | null };
}

interface SceneHooks {
  rebuildScenery: () => void;
  setLight: (clock: ClockState) => void;
  setElevation: (on: boolean) => void;
  goHome: () => void;
  showMoves: () => void;
  goTo: (x: number, z: number, zoom: number, lift?: number, side?: number) => void;
  hidePreview: () => void;
  refreshPreview: () => void;
  setExplore: (config: ExploreConfig | null) => void;
}

/** Where the camera of each open city is, so a rebuilt scene picks it up again. */
const lastView = new WeakMap<object, Rig>();

interface Rig {
  targetX: number;
  targetZ: number;
  targetY: number;
  zoom: number;
  tilt: number;
  yaw: number;
}

/**
 * Blue is what a building serves, orange its smoke, green the ground it may stand on. Yellow homes would get
 * a place in the service in hand, pale ones have one already.
 */
const AREA_COLORS = { reach: 0x3d8fd1, smoke: 0xc0662a, spots: 0x52ff8a, had: 0xe8f1f8, gain: 0xffd23f } as const;
const AREA_OPACITY = { reach: 0.3, smoke: 0.4, spots: 0.5, had: 0.35, gain: 0.75 } as const;
const SCENERY_COLORS: Record<string, [number, number]> = {
  'fishing-shed': [0x8c6b4f, 0x5b4636],
  'stone-barn': [0xb7ab95, 0x7a3d2c],
  'tea-hut': [0xc9a36b, 0x6b4a2e],
  watchtower: [0x9d9584, 0x5d5a52],
  'beach-hut': [0xe7d8b4, 0x3e8aa8],
  'coast-cottage': [0xf2ece0, 0x4f6f86],
  boathouse: [0x7f6047, 0x3f4c55],
  'lakeside-cabin': [0x9a7350, 0x4a5a3c],
};

function makeHatchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 9;
    for (let i = -64; i < 128; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 64, 64);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function toGeometry(data: MeshData, geometry = new THREE.BufferGeometry()): THREE.BufferGeometry {
  geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(data.normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(data.colors, 3));
  if (data.facade) geometry.setAttribute('aFacade', new THREE.BufferAttribute(data.facade, 2));
  geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * Daytime windows, drawn in the shader so a tower costs no extra triangles: each wall vertex carries
 * its column and floor, and every whole square of that grid gets one pane. Far away, where a pane is
 * smaller than a pixel, the grid fades to the wall's average so it never shimmers.
 */
function addFacadeShader(shader: { vertexShader: string; fragmentShader: string }): void {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec2 aFacade;\nvarying vec2 vFacade;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacade = aFacade;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec2 vFacade;')
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      if (vFacade.x >= 0.0) {
        vec2 cell = fract(vFacade);
        vec2 blur = fwidth(vFacade) + 0.002;
        vec2 low = smoothstep(vec2(0.27, 0.30) - blur, vec2(0.27, 0.30) + blur, cell);
        vec2 high = 1.0 - smoothstep(vec2(0.73, 0.80) - blur, vec2(0.73, 0.80) + blur, cell);
        float pane = low.x * low.y * high.x * high.y;
        pane = mix(pane, 0.23, smoothstep(0.35, 0.8, max(blur.x, blur.y)));
        vec3 glass = mix(vec3(0.05, 0.09, 0.14), vec3(0.20, 0.30, 0.38), cell.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, pane * 0.88);
      }`,
    );
}

/** A pan that stopped this long before the release does not glide on. */
const PAN_RELEASE_MS = 90;

/** How many footprints can be growing at once, and how long one takes. */
const RISE_SLOTS = 8;
const RISE_SECONDS = 1.2;

interface RiseSlot {
  /** x0, z0, x1, z1 of the footprint, in the scene's centred metres. */
  box: THREE.Vector4;
  /** The ground under it, and when it started. */
  info: THREE.Vector2;
}

interface RiseState {
  clock: { value: number };
  slots: RiseSlot[];
  next: number;
  /** The footprints of the last pass, by id, so one that has gone can be pulled down. */
  known: Set<string> | null;
  boxes: Map<string, FootprintBox>;
}

/**
 * The rise-in squash, shared by a mesh of walls and its night lights so the two never part: anything
 * inside a new footprint grows up out of the ground for RISE_SECONDS. `margin` widens the footprint
 * for a buffer whose vertices sit a little outside the walls (the window panes do).
 */
function addRiseShader(
  shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string },
  state: RiseState,
  margin = 0,
): void {
  shader.uniforms.uRiseBox = { value: state.slots.map((slot) => slot.box) };
  shader.uniforms.uRiseInfo = { value: state.slots.map((slot) => slot.info) };
  shader.uniforms.uRiseTime = state.clock;
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      uniform vec4 uRiseBox[${RISE_SLOTS}];
      uniform vec2 uRiseInfo[${RISE_SLOTS}];
      uniform float uRiseTime;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      for (int i = 0; i < ${RISE_SLOTS}; i++) {
        float p = (uRiseTime - uRiseInfo[i].y) / ${RISE_SECONDS.toFixed(2)};
        if (p >= 0.0 && p < 1.0 && position.x >= uRiseBox[i].x - ${margin.toFixed(2)} && position.x <= uRiseBox[i].z + ${margin.toFixed(2)} && position.z >= uRiseBox[i].y - ${margin.toFixed(2)} && position.z <= uRiseBox[i].w + ${margin.toFixed(2)}) {
          float e = 1.0 + 2.70158 * pow(p - 1.0, 3.0) + 1.70158 * pow(p - 1.0, 2.0);
          transformed.y = uRiseInfo[i].x + (transformed.y - uRiseInfo[i].x) * max(e, 0.02);
        }
      }`,
    );
}

/**
 * The night lights (day-night §2): lamps, lamp posts and lit windows, drawn unlit so the sun cannot
 * darken them. Each panel carries its own switch-on point in `aGlow`, and the clock's strength
 * fades it in — that is what lights a street's windows one by one through dusk.
 */
function makeNightMaterial(strength: { value: number }, rise?: RiseState): THREE.MeshBasicMaterial {
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    // Added to the scene, so lamp pools and windows glow and black adds nothing.
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNight = strength;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nuniform float uNight;\nvarying float vOn;\nvarying float vHalo;\nvarying vec2 vCorner;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvOn = smoothstep(aGlow, aGlow + 0.18, uNight);\nvHalo = normal.z < -0.01 ? 1.0 : 0.0;\nvCorner = normal.xy;',
      );
    // A halo's corners all start on the light and are spread across the screen (a billboard).
    if (!rise) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        'vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );\nif ( vHalo > 0.5 ) mvPosition.xy += normal.xy * ( -normal.z );\ngl_Position = projectionMatrix * mvPosition;',
      );
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vOn;\nvarying float vHalo;\nvarying vec2 vCorner;')
      .replace(
        '#include <dithering_fragment>',
        '#include <dithering_fragment>\nif ( vHalo > 0.5 ) { float r = length( vCorner ); if ( r > 1.0 ) discard; float f = 1.0 - r; gl_FragColor.rgb *= f * f; }\ngl_FragColor.a *= vOn;\nif (gl_FragColor.a < 0.01) discard;',
      );
    // A window pane stands 5 cm proud of its wall, so the rise box is widened for it: the panes then
    // grow with their walls instead of hanging above a half-built building.
    if (rise) addRiseShader(shader, rise, 0.25);
  };
  // Three caches a shader program by this key, and both night materials come from this one
  // function, so without it the buildings' material would reuse the road's program (no rise).
  material.customProgramCacheKey = () => (rise ? 'night-rise' : 'night');
  return material;
}

/** Put one glow buffer on a night mesh, with its per-vertex switch-on thresholds. */
function setGlowGeometry(mesh: THREE.Mesh, data: GlowMeshData): void {
  mesh.geometry.dispose();
  const geometry = toGeometry(data);
  geometry.setAttribute('aGlow', new THREE.BufferAttribute(data.thresholds, 1));
  mesh.geometry = geometry;
}

/** Ground material with an optional elevation view: contour lines every 5 m, bold every 25 m. */
function makeGroundMaterial(elevation: { value: number }): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const step = balance.terrain.canvas.contourStepMeters;
  const bold = balance.terrain.canvas.boldContourStepMeters;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uElevation = elevation;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vWorldY;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWorldY = (modelMatrix * vec4(transformed, 1.0)).y;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWorldY;\nuniform float uElevation;')
      .replace(
        '#include <dithering_fragment>',
        `#include <dithering_fragment>
        if (uElevation > 0.5) {
          float t = clamp((vWorldY + 10.0) / 160.0, 0.0, 1.0);
          vec3 ramp = mix(vec3(0.22, 0.52, 0.36), vec3(0.93, 0.83, 0.55), smoothstep(0.0, 0.5, t));
          ramp = mix(ramp, vec3(0.62, 0.38, 0.27), smoothstep(0.45, 1.0, t));
          vec3 lit = gl_FragColor.rgb;
          float shade = clamp(dot(lit, vec3(0.333)) * 2.2, 0.7, 1.2);
          vec3 color = ramp * shade;
          float a = vWorldY / ${step.toFixed(1)};
          float fine = 1.0 - clamp(abs(fract(a - 0.5) - 0.5) / max(fwidth(a), 1e-4), 0.0, 1.0);
          float b = vWorldY / ${bold.toFixed(1)};
          float thick = 1.0 - clamp(abs(fract(b - 0.5) - 0.5) / max(fwidth(b) * 1.8, 1e-4), 0.0, 1.0);
          color = mix(color, vec3(0.16, 0.13, 0.11), max(fine * 0.45, thick * 0.85));
          gl_FragColor.rgb = color;
        }`,
      );
  };
  return material;
}

/**
 * Snow lying on the roofs (`seasons-weather.md` §6): every up-facing surface takes a white cap, so
 * snow settles on a roof and a sill and leaves the walls alone. One uniform turns it on, so the
 * weather changes without rebuilding a mesh.
 */
function addSnowShader(
  shader: { uniforms: Record<string, THREE.IUniform>; vertexShader: string; fragmentShader: string },
  amount: { value: number },
): void {
  shader.uniforms.uSnow = amount;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSnowNormal;')
    .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvSnowNormal = objectNormal;');
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vSnowNormal;\nuniform float uSnow;')
    .replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
      if (uSnow > 0.001) {
        float up = smoothstep(0.45, 0.8, normalize(vSnowNormal).y);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.93, 0.955, 0.99), up * uSnow * 0.9);
      }`,
    );
}

/** A rain streak or a soft snowflake, so the falling points read as weather instead of squares. */
function makePrecipitationTexture(kind: PrecipitationKind): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    if (kind === 'rain') {
      const streak = ctx.createLinearGradient(16, 2, 16, 30);
      streak.addColorStop(0, 'rgba(215, 235, 248, 0)');
      streak.addColorStop(0.5, 'rgba(220, 238, 250, 0.95)');
      streak.addColorStop(1, 'rgba(215, 235, 248, 0)');
      ctx.strokeStyle = streak;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(16, 3);
      ctx.lineTo(16, 29);
      ctx.stroke();
    } else {
      const flake = ctx.createRadialGradient(16, 16, 1, 16, 16, 10);
      flake.addColorStop(0, 'rgba(255, 255, 255, 1)');
      flake.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = flake;
      ctx.beginPath();
      ctx.arc(16, 16, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function CityScene(props: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  const hooksRef = useRef<SceneHooks>({
    rebuildScenery: () => {},
    setLight: () => {},
    setElevation: () => {},
    goHome: () => {},
    showMoves: () => {},
    goTo: () => {},
    hidePreview: () => {},
    refreshPreview: () => {},
    setExplore: () => {},
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      return;
    }
    const world = propsRef.current.world;
    const m = world.cellMeters;
    const mapMeters = world.size * m;
    const half = mapMeters / 2;

    const scene = new THREE.Scene();
    const sky = new THREE.Color(0xa9cfe0);
    scene.background = sky.clone();
    scene.fog = new THREE.Fog(0xa9cfe0, 2600, 9000);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.5, 14000);
    const detected = detectQuality(renderer.getContext(), {
      search: window.location.search,
      coarsePointer: window.matchMedia?.('(pointer: coarse)').matches,
      width: window.innerWidth,
    });
    const preset = resolvePreset(propsRef.current.preset, detected, window.location.search);
    const plan = GRAPHICS_PLANS[preset];
    const shadows = plan.shadows;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, plan.pixelRatioCap));
    renderer.shadowMap.enabled = shadows;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.dataset.quality = preset;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.touchAction = 'none';
    mount.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xeef4ff, 0x8d8f78, 1.15);
    scene.add(hemi);
    // The sun stands behind the player's shoulder at the starting camera (south-east), so the walls that
    // face the player are lit. It used to stand behind the city and every home read as a dark box.
    const sun = new THREE.DirectionalLight(0xfff0d2, 2.6);
    const sunDirection = new THREE.Vector3(0.24, 0.72, 0.65).normalize();
    sun.position.copy(sunDirection).multiplyScalar(1000);
    sun.castShadow = shadows;
    sun.shadow.mapSize.set(plan.shadowMapSize, plan.shadowMapSize);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.25;
    scene.add(sun, sun.target);
    /** Keep the sun's shadow box around what the camera is looking at. */
    const fitShadow = (x: number, y: number, z: number, zoom: number) => {
      const reach = Math.min(1100, Math.max(140, zoom * 1.1));
      const cam = sun.shadow.camera;
      cam.left = -reach;
      cam.right = reach;
      cam.top = reach;
      cam.bottom = -reach;
      cam.near = 1;
      cam.far = 4000;
      cam.updateProjectionMatrix();
      sun.target.position.set(x, y, z);
      sun.position.copy(sunDirection).multiplyScalar(1600).add(sun.target.position);
    };

    // ---- Ground, water, skirt (chunked) -------------------------------
    const elevationUniform = { value: propsRef.current.elevation ? 1 : 0 };
    const groundMaterial = makeGroundMaterial(elevationUniform);
    const waterTime = { value: 0 };
    const waterMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      // Matte enough that a big sea never turns into one white glare.
      roughness: 0.62,
      metalness: 0,
      depthWrite: false,
    });
    // Gentle moving ripples: brightness waves across the surface (our own shader tweak).
    waterMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = waterTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vWaterXZ;')
        // Water lies flat: a sloping river lit by its own triangles showed every facet.
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3( 0.0, 1.0, 0.0 );')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWaterXZ = (modelMatrix * vec4(transformed, 1.0)).xz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec2 vWaterXZ;\nuniform float uTime;')
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          vec2 p = vWaterXZ;
          float wave = sin(p.x * 0.113 + p.y * 0.071 + uTime * 0.8)
            + 0.7 * sin(p.x * -0.067 + p.y * 0.157 - uTime * 0.6)
            + 0.4 * sin(p.x * 0.31 - p.y * 0.23 + uTime * 1.3);
          gl_FragColor.rgb *= 0.97 + wave * 0.03;
          // Thin glints that open and close along the ripples. The two trains are bent by a slow drift
          // first: straight ones cross in a grid and the river looked dotted.
          float near = 1.0 - smoothstep(250.0, 700.0, vViewPosition.z);
          vec2 q = p + vec2(sin(p.y * 0.083 + uTime * 0.31), cos(p.x * 0.071 - uTime * 0.27)) * 4.5;
          float line = sin(q.x * 0.34 + q.y * 0.52 + uTime * 0.9 + sin(q.x * 0.19 - q.y * 0.11) * 2.2);
          float patchy = smoothstep(0.15, 0.95, sin(q.x * 0.117 - q.y * 0.063 + uTime * 0.4) * sin(q.x * 0.053 + q.y * 0.129 - uTime * 0.23) + 0.35);
          gl_FragColor.rgb += gl_FragColor.rgb * 0.28 * smoothstep(0.9, 1.0, line) * patchy * near;`,
        );
    };
    const skirtMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    const groundGroup = new THREE.Group();
    const waterGroup = new THREE.Group();
    scene.add(groundGroup, waterGroup);
    const chunkMeshes = new Map<number, THREE.Mesh>();
    // A new scene (also React's dev double-mount) must draw every chunk.
    world.markAllDirty();
    const waterMeshes = new Map<number, THREE.Mesh>();
    const skirt = new THREE.Mesh(toGeometry(buildSkirtMesh(world)), skirtMaterial);
    scene.add(skirt);

    // Rise-in: a building or service that has just been finished grows up out of the ground. The
    // meshes are merged, so the shader is told which footprints are new (up to 8 at a time) and
    // squashes anything inside them towards the ground for the first 1.2 s.
    const riseClock = { value: 0 };
    // Smoke, turning parts, and the crumble of a demolished building. Low graphics leaves them out.
    const cityMotion = new CityMotion(scene, shadows);
    const crowd = new CrowdMesh(scene, shadows);
    let fun: Fun | null = null;
    const reachRing = new ReachRing(scene);
    const motionSink = () => (shadows ? emptyMotion() : undefined);
    /** 0 at night to 1 in full day, so smoke is lit like everything else. */
    let daylight = 1;
    const sceneStart = performance.now();
    const makeRise = (): RiseState => ({
      clock: riseClock,
      slots: Array.from(
        { length: RISE_SLOTS },
        (): RiseSlot => ({ box: new THREE.Vector4(0, 0, 0, 0), info: new THREE.Vector2(0, -100) }),
      ),
      next: 0,
      known: null,
      boxes: new Map(),
    });
    const applyRise = (material: THREE.MeshStandardMaterial, state: RiseState) => {
      material.onBeforeCompile = (shader) => addRiseShader(shader, state);
    };
    /** A footprint in scene metres, with the lowest ground under it. */
    const footprintOf = (record: { x0: number; z0: number; x1: number; z1: number }): FootprintBox => {
      const middle = (world.size * world.cellMeters) / 2;
      let base = Infinity;
      for (let dx = 0; dx <= record.x1 - record.x0 + 1; dx += 1) {
        for (let dz = 0; dz <= record.z1 - record.z0 + 1; dz += 1) {
          base = Math.min(base, world.cornerHeight(record.x0 + dx, record.z0 + dz));
        }
      }
      return {
        x0: record.x0 * world.cellMeters - middle - 0.1,
        z0: record.z0 * world.cellMeters - middle - 0.1,
        x1: (record.x1 + 1) * world.cellMeters - middle + 0.1,
        z1: (record.z1 + 1) * world.cellMeters - middle + 0.1,
        base,
      };
    };
    /**
     * Compare the records with the last pass: a new one rises, and one that has gone crumbles out of
     * the old mesh (so call this before that is thrown away). Reduced motion does neither.
     */
    const noteRises = (
      state: RiseState,
      records: ReadonlyArray<{ id: string; x0: number; z0: number; x1: number; z1: number; daysLeft?: number }>,
      old: THREE.BufferGeometry,
      /** The walls of a record that are not in the merged mesh. */
      piecesOf?: (id: string) => MeshData | null,
    ) => {
      // A site and the finished building share an id; the key tells them apart, so finishing rises too.
      const keyOf = (record: { id: string; daysLeft?: number }) => `${record.id}${(record.daysLeft ?? 0) > 0 ? ':site' : ''}`;
      const ids = new Set(records.map(keyOf));
      const boxes = new Map(records.map((record) => [record.id, state.boxes.get(record.id) ?? footprintOf(record)]));
      if (state.known && !propsRef.current.reducedMotion) {
        if (shadows) {
          let pulled = 0;
          for (const [id, box] of state.boxes) {
            if (boxes.has(id)) continue;
            const pieces = piecesOf?.(id);
            const walls = pieces ? toGeometry(pieces) : old;
            cityMotion.crumble(walls, box);
            if (walls !== old) walls.dispose();
            pulled += 1;
            if (pulled >= motionRules.crumble.maxAtOnce) break;
          }
        }
        for (const record of records) {
          if (state.known.has(keyOf(record))) continue;
          const box = footprintOf(record);
          boxes.set(record.id, box);
          const slot = state.slots[state.next % RISE_SLOTS];
          state.next += 1;
          slot.box.set(box.x0, box.z0, box.x1, box.z1);
          slot.info.set(box.base, riseClock.value);
        }
      }
      state.known = ids;
      state.boxes = boxes;
    };
    const riseActive = (state: RiseState) => state.slots.some((slot) => riseClock.value - slot.info.y < RISE_SECONDS);
    const buildingRise = makeRise();
    const serviceRise = makeRise();
    const utilityRise = makeRise();
    const landmarkRise = makeRise();

    // Night lights: one unlit mesh each for the road, the decor and the buildings. They share the
    // clock's material; the buildings get their own copy that also grows with the rise, so the lit
    // windows climb with their walls instead of hanging above a half-built building.
    const nightStrength = { value: 0 };
    const nightMaterial = makeNightMaterial(nightStrength);
    const buildingNightMaterial = makeNightMaterial(nightStrength, buildingRise);
    const makeNightMesh = (material = nightMaterial) => {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      scene.add(mesh);
      return mesh;
    };

    // Roads: one draped ribbon mesh, rebuilt only when the road graph changes.
    const roadMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.9,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const roadMesh = new THREE.Mesh(new THREE.BufferGeometry(), roadMaterial);
    roadMesh.receiveShadow = true;
    scene.add(roadMesh);
    const roadNight = makeNightMesh();

    // ---- Weather in the scene (§6, §12) ---------------------------------
    // Rain and snow fall here instead of in the CSS wash: a capped field of points that rides with
    // the camera, glossy dark roads while it rains, and snow lying on the roofs. Low graphics and
    // reduced motion keep the tint only (§12), so none of this draws for them.
    const snowAmount = { value: 0 };
    /** Snow on every up-facing surface, chained onto whatever shader the material already has. */
    const applySnow = (material: THREE.MeshStandardMaterial, key: string) => {
      const previous = material.onBeforeCompile.bind(material);
      material.onBeforeCompile = (shader, renderer) => {
        previous(shader, renderer);
        addSnowShader(shader, snowAmount);
      };
      material.customProgramCacheKey = () => key;
      material.needsUpdate = true;
    };
    applySnow(cityMotion.solid, 'snow-motion');
    const rainTexture = makePrecipitationTexture('rain');
    const snowTexture = makePrecipitationTexture('snow');
    const precipMaterial = new THREE.PointsMaterial({
      size: 3.2,
      map: rainTexture,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const precip = new THREE.Points(new THREE.BufferGeometry(), precipMaterial);
    precip.frustumCulled = false;
    precip.visible = false;
    precip.renderOrder = 3;
    scene.add(precip);
    let precipKind: PrecipitationKind | null = null;
    let precipSpeeds: Float32Array | null = null;
    let precipCount = 0;
    let weatherKey = '';
    /** Re-read what the sky should look like, and change the scene only when it actually differs. */
    const syncWeather = () => {
      const state = propsRef.current.weather ?? 'clear';
      const look = weatherLook(state, {
        preset,
        reducedMotion: propsRef.current.reducedMotion === true,
      });
      const key = `${state}:${look.particles ?? 'none'}:${look.count}:${look.wet}:${look.snow}`;
      if (key === weatherKey) return;
      weatherKey = key;
      // Wet asphalt: darker and glossier, so the sun and the night lamps catch on it.
      // Any glossier and a low sun turns whole streets into one white glare (play-test 2026-12-27).
      const wetRoad = balance.light.wetRoad;
      roadMaterial.roughness = look.wet ? wetRoad.roughness : 0.9;
      roadMaterial.metalness = look.wet ? wetRoad.metalness : 0;
      roadMaterial.color.set(look.wet ? wetRoad.tint : 0xffffff);
      snowAmount.value = look.snow;
      if (look.particles && look.count > 0) {
        const field = particleField(look.particles, look.count, 20261120);
        precipKind = look.particles;
        precipCount = look.count;
        precipSpeeds = field.speeds;
        precip.geometry.dispose();
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(field.positions, 3));
        precip.geometry = geometry;
        precipMaterial.map = look.particles === 'snow' ? snowTexture : rainTexture;
        // Sized to read at the ordinary zoom (about 300 m out) and not to swallow the map close up.
        precipMaterial.size = look.particles === 'snow' ? 7 : 8;
        precipMaterial.color.setHex(look.particles === 'snow' ? 0xffffff : 0xdcecf7);
        precipMaterial.opacity = 0.9;
        precipMaterial.needsUpdate = true;
        precip.visible = true;
      } else {
        precip.visible = false;
        precipKind = null;
        precipCount = 0;
        precipSpeeds = null;
      }
      // The mount's own record of the scene it built, like `data-quality` (read by the browser test).
      mount.dataset.weather = state;
      mount.dataset.precipitation = look.particles ?? 'none';
      mount.dataset.wet = look.wet ? 'on' : 'off';
      mount.dataset.snow = look.snow.toFixed(1);
      needsDraw = true;
    };
    /** Step the falling field; it rides with the camera, so a pan never walks out of the rain. */
    const updatePrecipitation = (dt: number, seconds: number) => {
      if (!precip.visible || precipCount === 0 || !precipSpeeds) return;
      const attribute = precip.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (!attribute) return;
      const positions = attribute.array as Float32Array;
      const snowing = precipKind === 'snow';
      for (let i = 0; i < precipCount; i += 1) {
        const base = i * 3;
        positions[base + 1] -= precipSpeeds[i] * dt;
        if (positions[base + 1] < 0) positions[base + 1] += PARTICLE_BOX.height;
        // Snow sways; rain is blown along by the same wind that feeds the turbines.
        positions[base] += (snowing ? Math.sin(seconds * 1.7 + i) * 4 : 12) * dt;
        if (positions[base] > PARTICLE_BOX.spread) positions[base] -= PARTICLE_BOX.spread * 2;
        else if (positions[base] < -PARTICLE_BOX.spread) positions[base] += PARTICLE_BOX.spread * 2;
      }
      attribute.needsUpdate = true;
      precip.position.set(rig.targetX, 0, rig.targetZ);
      needsDraw = true;
    };

    // Zones: one flat, see-through overlay over every zoned cell, rebuilt when the world changes.
    const zoneMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const zoneOverlay = new THREE.Mesh(new THREE.BufferGeometry(), zoneMaterial);
    zoneOverlay.renderOrder = 3;
    zoneOverlay.frustumCulled = false;
    scene.add(zoneOverlay);
    // Districts: one flat, see-through overlay in each district's own colour (Phase 13).
    const districtMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    });
    const districtOverlay = new THREE.Mesh(new THREE.BufferGeometry(), districtMaterial);
    districtOverlay.renderOrder = 3;
    districtOverlay.frustumCulled = false;
    scene.add(districtOverlay);
    let districtVersion = -1;
    const syncDistricts = () => {
      districtOverlay.visible = propsRef.current.showDistricts === true;
      if (!districtOverlay.visible) return;
      if (districtVersion === world.districtRevision) return;
      districtVersion = world.districtRevision;
      districtOverlay.geometry.dispose();
      districtOverlay.geometry = toGeometry(buildDistrictMesh(world));
      needsDraw = true;
    };

    let zoneVersion = '';
    const syncZones = () => {
      // Its own counter: painting terrain, drawing a road or bulldozing must not rebuild the
      // whole zone overlay (only a zone cell or the colour mode changing does).
      const mode = propsRef.current.colorMode ?? 'normal';
      const key = `${world.zoneRevision}:${mode}`;
      if (zoneVersion === key) return;
      zoneVersion = key;
      zoneOverlay.geometry.dispose();
      lotMarkers.geometry.dispose();
      zoneOverlay.geometry = toGeometry(buildZoneMesh(world, { mode }));
      needsDraw = true;
    };

    // Lot markers (P-3.3): one amber diamond per waiting lot, red when its road is gone.
    const lotMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const lotMarkers = new THREE.Mesh(new THREE.BufferGeometry(), lotMaterial);
    lotMarkers.renderOrder = 4;
    lotMarkers.frustumCulled = false;
    scene.add(lotMarkers);
    let lotVersion = '';
    const syncLots = () => {
      // Reading the lots works them out when they are dirty, which is what moves the revision.
      lotsOf(world);
      const mode = propsRef.current.colorMode ?? 'normal';
      // A plot that gets its builders loses its marker and pegs, which moves the buildings, not the lots.
      const revision = `${world.lotRevision}:${world.buildingRevision}:${mode}`;
      if (lotVersion === revision) return;
      lotVersion = revision;
      lotMarkers.geometry.dispose();
      lotMarkers.geometry = toGeometry(buildLotMesh(world, mode));
      needsDraw = true;
    };

    // Grown buildings (P-3.4): one merged mesh, one draw call, rebuilt only when one changes.
    const buildingMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    applyRise(buildingMaterial, buildingRise);
    applySnow(buildingMaterial, 'snow-buildings');
    const withoutWindows = buildingMaterial.onBeforeCompile.bind(buildingMaterial);
    buildingMaterial.onBeforeCompile = (shader, owner) => {
      withoutWindows(shader, owner);
      addFacadeShader(shader);
    };
    const buildingMesh = new THREE.Mesh(new THREE.BufferGeometry(), buildingMaterial);
    buildingMesh.castShadow = true;
    buildingMesh.receiveShadow = true;
    buildingMesh.frustumCulled = false;
    scene.add(buildingMesh);
    const buildingNight = makeNightMesh(buildingNightMaterial);
    // The buildings that grew on zones: catalogue models, drawn as shared copies.
    const cityModels = new CityModels(scene, nightStrength, shadows, preset);
    applySnow(cityModels.material, 'snow-models');
    const growing = (id: string) => {
      const box = buildingRise.boxes.get(id);
      if (!box) return 1;
      for (const slot of buildingRise.slots) {
        const p = (riseClock.value - slot.info.y) / RISE_SECONDS;
        if (p < 0 || p >= 1 || slot.box.x !== box.x0 || slot.box.y !== box.z0) continue;
        return 1 + 2.70158 * (p - 1) ** 3 + 1.70158 * (p - 1) ** 2;
      }
      return 1;
    };
    let buildingVersion = -1;
    let siteSignature = 0;
    let dark = new Set<string>();
    let darkKey = '';
    let darkDrawn = '';
    let darkChecked = 0;
    /**
     * In a big city one part of the picture is made anew on each screen update, and none while midnight is
     * being worked out, so the picture never stands still for long. A part that has to wait is asked again
     * on the next update. In a small city everything follows at once.
     */
    let restFrames = 0;
    let lateFrames = 0;
    const mayRebuild = (): boolean => {
      if (world.population < balance.performance.spreadNightFrom || firstDraw) return true;
      if (restFrames > 0 || propsRef.current.nightBusy) return false;
      restFrames = 2;
      return true;
    };
    let firstDraw = true;
    // In a big city some site is always finishing. Those wait for one another; what the player does shows at once.
    let builtAt = -Infinity;
    let touchedAt = -Infinity;
    const noteTouch = () => {
      touchedAt = performance.now();
    };
    window.addEventListener('pointerup', noteTouch, true);
    window.addEventListener('keydown', noteTouch, true);
    const syncBuildings = () => {
      // A site fills in step by step as days pass, which does not bump the revision.
      const signature = siteStageSignature(world.buildings);
      // Who has a light on changes with the power and the people, not with the building list: looked at
      // twice a second.
      const at = performance.now();
      if (buildingVersion !== world.buildingRevision || at - darkChecked > 500) {
        darkChecked = at;
        dark = darkBuildings(world);
        darkKey = [...dark].join();
      }
      if (buildingVersion === world.buildingRevision && signature === siteSignature && darkKey === darkDrawn) return;
      if (world.population >= balance.performance.spreadNightFrom && at - builtAt < balance.performance.rebuildEveryMs && at - touchedAt > 1000) return;
      if (!mayRebuild()) return;
      builtAt = at;
      buildingVersion = world.buildingRevision;
      siteSignature = signature;
      darkDrawn = darkKey;
      noteRises(buildingRise, world.buildings, buildingMesh.geometry, (id) => cityModels.piecesOf(id));
      buildingMesh.geometry.dispose();
      const glow = emptyGlow();
      const motion = motionSink();
      const models: ModelItem[] = [];
      buildingMesh.geometry = toGeometry(buildBuildingMesh(world, glow, motion, dark, models));
      cityModels.set(models);
      if (motion) cityMotion.setSources('buildings', motion);
      setGlowGeometry(buildingNight, toGlowMesh(glow));
      needsDraw = true;
    };

    // Service buildings (P-6.2): schools, clinics, stations, cemeteries and parks.
    // A park pad and a cemetery's ground sit a few centimetres above the terrain, so the material
    // is biased towards the camera: without it the flat parts fight the ground for the pixel.
    const serviceMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.85,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    applyRise(serviceMaterial, serviceRise);
    applySnow(serviceMaterial, 'snow-services');
    const serviceMesh = new THREE.Mesh(new THREE.BufferGeometry(), serviceMaterial);
    serviceMesh.castShadow = true;
    serviceMesh.receiveShadow = true;
    serviceMesh.frustumCulled = false;
    scene.add(serviceMesh);
    let serviceVersion = -1;
    const syncServices = () => {
      if (serviceVersion === world.serviceRevision) return;
      serviceVersion = world.serviceRevision;
      noteRises(serviceRise, world.services, serviceMesh.geometry);
      serviceMesh.geometry.dispose();
      const motion = motionSink();
      serviceMesh.geometry = toGeometry(buildServiceMesh(world, motion));
      if (motion) cityMotion.setSources('services', motion);
      needsDraw = true;
    };

    // Painted ground (Phase 13B): one flat square a cell, a hair above the terrain. It sits under
    // the zone and district overlays, so a painted yard still reads through a layer.
    const surfaceMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const paintedMesh = new THREE.Mesh(new THREE.BufferGeometry(), surfaceMaterial);
    paintedMesh.receiveShadow = true;
    paintedMesh.frustumCulled = false;
    scene.add(paintedMesh);
    let surfaceVersion = -1;
    const syncSurfaces = () => {
      if (surfaceVersion === world.surfaceRevision) return;
      surfaceVersion = world.surfaceRevision;
      paintedMesh.geometry.dispose();
      paintedMesh.geometry = toGeometry(buildSurfaceMesh(world));
      needsDraw = true;
    };

    // Yard props (Phase 13B): one merged mesh of our own simple shapes.
    const decorMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
    applySnow(decorMaterial, 'snow-decor');
    const decorMesh = new THREE.Mesh(new THREE.BufferGeometry(), decorMaterial);
    decorMesh.castShadow = true;
    decorMesh.receiveShadow = true;
    decorMesh.frustumCulled = false;
    scene.add(decorMesh);
    const decorNight = makeNightMesh();
    let decorVersion = -1;
    const syncDecor = () => {
      if (decorVersion === world.decorRevision) return;
      decorVersion = world.decorRevision;
      decorMesh.geometry.dispose();
      const glow = emptyGlow();
      decorMesh.geometry = toGeometry(buildDecorMesh(world, glow));
      setGlowGeometry(decorNight, toGlowMesh(glow));
      needsDraw = true;
    };

    // Landmarks (Phase 13B): five own-shape buildings, one merged mesh.
    const landmarkMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
    applyRise(landmarkMaterial, landmarkRise);
    applySnow(landmarkMaterial, 'snow-landmarks');
    const landmarkMesh = new THREE.Mesh(new THREE.BufferGeometry(), landmarkMaterial);
    landmarkMesh.castShadow = true;
    landmarkMesh.receiveShadow = true;
    landmarkMesh.frustumCulled = false;
    scene.add(landmarkMesh);
    let landmarkVersion = -1;
    const syncLandmarks = () => {
      if (landmarkVersion === world.landmarkRevision) return;
      landmarkVersion = world.landmarkRevision;
      noteRises(landmarkRise, world.landmarks.map((record) => ({ ...record, daysLeft: record.left })), landmarkMesh.geometry);
      landmarkMesh.geometry.dispose();
      landmarkMesh.geometry = toGeometry(buildLandmarkMesh(world));
      needsDraw = true;
    };

    // District names (Phase 13B): one sprite a district, at most 64, from the medium zoom out.
    // Sprites keep 64 labels cheap and always facing the camera, whatever way it is turned.
    const labelGroup = new THREE.Group();
    labelGroup.renderOrder = 20;
    scene.add(labelGroup);
    let labelVersion = -1;
    const syncLabels = () => {
      if (labelVersion === world.districtRevision) return;
      labelVersion = world.districtRevision;
      for (const child of [...labelGroup.children]) {
        labelGroup.remove(child);
        const sprite = child as THREE.Sprite;
        sprite.material.map?.dispose();
        sprite.material.dispose();
      }
      const half = (world.size * world.cellMeters) / 2;
      for (const label of districtLabels(world)) {
        // The name is measured first, so a short name gets a small chip instead of a wide empty
        // slab: the sprite is then scaled by the chip's own proportions (Phase 13B play-test).
        const text = label.name.slice(0, 24);
        const font = '600 56px system-ui, -apple-system, Segoe UI, sans-serif';
        const pad = 34;
        const measure = document.createElement('canvas').getContext('2d');
        if (!measure) continue;
        measure.font = font;
        const textWidth = Math.ceil(measure.measureText(text).width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(160, textWidth + pad * 2);
        canvas.height = 128;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        const radius = 26;
        ctx.beginPath();
        ctx.roundRect(0, 0, canvas.width, 128, radius);
        ctx.fillStyle = 'rgba(18,22,28,0.78)';
        ctx.fill();
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(0, 0, canvas.width, 128, radius);
        ctx.clip();
        ctx.fillStyle = label.color;
        ctx.fillRect(0, 112, canvas.width, 16);
        ctx.restore();
        ctx.fillStyle = '#f4f1e8';
        ctx.font = font;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, canvas.width / 2, 56);
        const texture = new THREE.CanvasTexture(canvas);
        texture.colorSpace = THREE.SRGBColorSpace;
        const material = new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          depthWrite: false,
          depthTest: false,
          sizeAttenuation: false,
        });
        const sprite = new THREE.Sprite(material);
        sprite.position.set(
          label.x * world.cellMeters - half,
          world.surfaceHeightAt(label.x, label.z) + 18,
          label.z * world.cellMeters - half,
        );
        const height = 0.042;
        sprite.scale.set((height * canvas.width) / 128, height, 1);
        sprite.renderOrder = 20;
        labelGroup.add(sprite);
      }
      needsDraw = true;
    };

    // Fire (P-6.5): flames and smoke over what is burning, and a scorched pad where a ruin stands.
    // One draw call, rebuilt only when a fire starts, goes out or becomes a ruin.
    const fireMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    // The flames lick and sway, the smoke billows: moved in the vertex shader from a time uniform,
    // so a fire costs no extra geometry rebuilds. fx = (kind, phase, height along the flame).
    const fireTime = { value: 0 };
    fireMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.uFireTime = fireTime;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 aFx;\nuniform float uFireTime;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          if (aFx.x < 0.5) {
            float k = aFx.z;
            float t = uFireTime * 7.0 + aFx.y * 5.0;
            transformed.x += (sin(t) * 0.5 + sin(t * 2.3) * 0.25) * k;
            transformed.z += cos(t * 1.7) * 0.4 * k;
            transformed.y += ((sin(t * 1.9) * 0.5 + 0.5) * 1.6 - 0.8) * k;
          } else if (aFx.x < 1.5) {
            float t = uFireTime * 1.1 + aFx.y;
            transformed.y += sin(t) * 1.8 + 1.2;
            transformed.x += sin(t * 0.6) * 2.2;
            transformed.z += cos(t * 0.5) * 1.4;
          }`,
        );
    };
    const fireMesh = new THREE.Mesh(new THREE.BufferGeometry(), fireMaterial);
    fireMesh.frustumCulled = false;
    fireMesh.renderOrder = 6;
    scene.add(fireMesh);
    let fireVersion = -1;
    const syncFires = () => {
      if (fireVersion === world.fireRevision) return;
      fireVersion = world.fireRevision;
      fireMesh.geometry.dispose();
      const fireData = buildFireMesh(world);
      fireMesh.geometry = toGeometry(fireData);
      fireMesh.geometry.setAttribute('aFx', new THREE.BufferAttribute(fireData.fx, 3));
      needsDraw = true;
    };

    // Utilities (P-4.2 – 4.4): plants, pylons, plus the tint of the open layer.
    const utilityMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    applyRise(utilityMaterial, utilityRise);
    applySnow(utilityMaterial, 'snow-utilities');
    const utilityMesh = new THREE.Mesh(new THREE.BufferGeometry(), utilityMaterial);
    utilityMesh.castShadow = true;
    utilityMesh.receiveShadow = true;
    utilityMesh.frustumCulled = false;
    scene.add(utilityMesh);
    // The pins over buildings without a utility: one screen size at any zoom, joined when far away.
    const pinLayer = new SupplyPinLayer();
    scene.add(pinLayer.group);
    /** What the builder teams work on, and what waits for them. */
    const siteLayer = new SupplyPinLayer();
    scene.add(siteLayer.group);
    const transitLayer = new TransitLayer();
    scene.add(transitLayer.group);
    let transitKey = '';
    const syncTransit = () => {
      const view = explore ? null : (propsRef.current.transit ?? null);
      const key = view ? `${world.transitVersion ?? 0}:${world.roads.version}:${view.draft.join()}` : '';
      if (key === transitKey) return;
      transitKey = key;
      transitLayer.set(world, view);
      needsDraw = true;
    };
    let pinReport: unknown = null;
    let pinSize = 0;
    let pinsCheckedAt = 0;
    let siteKey = '';
    let signLayer: SignLayer | null = null;
    let signMark: unknown[] = [];
    let stopped: ReturnType<SignLayer['stopped']> = null;
    const syncPins = (now: number) => {
      const shown = !explore && propsRef.current.supplyPins !== false;
      if (pinLayer.group.visible !== shown) needsDraw = true;
      pinLayer.group.visible = shown;
      siteLayer.group.visible = shown;
      const cell = pinCell(rig.zoom);
      // The supply solve is cached, but a moving-in crowd renews it: a few looks a second are plenty.
      const signs = propsRef.current.signs ?? null;
      signs?.setShown(shown);
      if (!shown || (cell === pinSize && now - pinsCheckedAt < 300)) return;
      pinsCheckedAt = now;
      // The later signs follow the city's warnings, which are looked at once an hour.
      const mark = signs?.mark() ?? [];
      const fresh = signs !== signLayer || mark.some((item, index) => item !== signMark[index]);
      signLayer = signs;
      signMark = mark;
      if (fresh) stopped = signs?.stopped() ?? null;
      const sites = sitePins(world, cell, stopped);
      const sitesNow = sitePinsKey(sites);
      const sitesMoved = sitesNow !== siteKey;
      if (sitesMoved) {
        siteKey = sitesNow;
        siteLayer.set(sites, world);
        needsDraw = true;
      }
      const report = solveUtilities(world);
      if (report === pinReport && cell === pinSize && !fresh) {
        if (sitesMoved) signs?.sync([...pinLayer.pins, ...sites]);
        return;
      }
      pinReport = report;
      pinSize = cell;
      pinLayer.set(supplyPins(world, report, cell, signs?.more()), world);
      signs?.sync([...pinLayer.pins, ...sites]);
      needsDraw = true;
    };
    const layerMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    });
    const layerMesh = new THREE.Mesh(new THREE.BufferGeometry(), layerMaterial);
    layerMesh.renderOrder = 2;
    layerMesh.frustumCulled = false;
    scene.add(layerMesh);
    let utilityVersion = '';
    const syncUtilities = () => {
      const key = `${world.utilityRevision}:${utilitySiteSignature(world.utilities)}`;
      if (utilityVersion === key || !mayRebuild()) return;
      utilityVersion = key;
      noteRises(utilityRise, world.utilities, utilityMesh.geometry);
      utilityMesh.geometry.dispose();
      const motion = motionSink();
      utilityMesh.geometry = toGeometry(buildUtilityMesh(world, motion));
      if (motion) cityMotion.setSources('utilities', motion);
      needsDraw = true;
    };
    let layerKey = '';
    const syncLayer = () => {
      const wanted = propsRef.current.layerId;
      const mode = propsRef.current.colorMode ?? 'normal';
      const key = `${wanted ?? ''}:${world.revision}:${mode}`;
      if (layerKey === key || !mayRebuild()) return;
      layerKey = key;
      layerMesh.geometry.dispose();
      layerMesh.geometry = wanted
        ? toGeometry(buildLayerMesh(world, layerView(world, wanted), mode, drawnHeight))
        : new THREE.BufferGeometry();
      layerMesh.visible = Boolean(wanted);
      needsDraw = true;
    };

    let roadVersion = -1;
    const syncRoads = () => {
      if (roadVersion === world.roads.version) return;
      roadVersion = world.roads.version;
      treesDirty = true;
      roadMesh.geometry.dispose();
      // Low quality keeps the plain lamp posts and drops the kerb walls and bay ticks (F-2.5).
      const glow = emptyGlow();
      roadMesh.geometry = toGeometry(buildRoadMesh(world, plan.roadDetail, glow));
      setGlowGeometry(roadNight, toGlowMesh(glow));
      needsDraw = true;
    };

    // ---- Visible traffic (P-11.2) ---------------------------------------
    // Four body shapes (car, bus, truck cab, the open-top tour bus), each an instanced body plus an
    // instanced glass piece, with the tour bus's signboard and livery band on their own instanced
    // mesh, plus shared instanced wheels and lights: 1,000 vehicles still cost a handful of draws.
    // The simulation is real seconds, not game minutes: a jam looks jammed at any speed.
    const vehicleSim = createVehicleSim();
    const signals = new SignalMesh(scene, shadows);
    const maxVehicles = Math.max(1, VEHICLE_RULES.nearCap);
    const vehicleBodyMat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.25 });
    const vehicleGlassMat = new THREE.MeshStandardMaterial({ roughness: 0.15, metalness: 0.4 });
    const vehicleDetailMat = new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05, vertexColors: true });
    const vehicleLightMat = new THREE.MeshStandardMaterial({
      roughness: 0.4,
      vertexColors: true,
      emissive: 0x442200,
    });
    const vehicleGeos: THREE.BufferGeometry[] = [];
    const makeInstanced = (geo: THREE.BufferGeometry, mat: THREE.Material, capacity: number) => {
      vehicleGeos.push(geo);
      const mesh = new THREE.InstancedMesh(geo, mat, capacity);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.castShadow = shadows;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    const vehicleShapes = (['car', 'bus', 'cab', 'tour'] as const).map((shape) => {
      // Only the tour bus has parts in their own colours; the others keep three draw calls each.
      const trim = trimGeometry(shape);
      return {
        shape,
        body: makeInstanced(bodyGeometry(shape), vehicleBodyMat, maxVehicles),
        glass: makeInstanced(glassGeometry(shape), vehicleGlassMat, maxVehicles),
        lights: makeInstanced(lightsGeometry(shape), vehicleLightMat, maxVehicles),
        trim: trim ? makeInstanced(trim, vehicleDetailMat, maxVehicles) : null,
      };
    });
    const vehicleWheels = makeInstanced(wheelGeometry(), vehicleDetailMat, maxVehicles * 4);
    const vehicleAllMeshes = [
      ...vehicleShapes.flatMap((entry) => [entry.body, entry.glass, entry.lights]),
      ...vehicleShapes.flatMap((entry) => (entry.trim ? [entry.trim] : [])),
      vehicleWheels,
    ];
    const vehicleColor = new THREE.Color();
    const vehicleQuat = new THREE.Quaternion();
    const vehiclePos = new THREE.Vector3();
    const vehicleScale = new THREE.Vector3();
    const vehicleMatrix = new THREE.Matrix4();
    const vehicleLocal = new THREE.Vector3();
    const vehicleYaws = new Map<number, number>();
    const vehicleFrustum = new THREE.Frustum();
    const vehicleViewMatrix = new THREE.Matrix4();
    const vehicleSphere = new THREE.Sphere(new THREE.Vector3(), 12);
    const updateVehicles = (dt: number) => {
      // What the camera can see (with a margin for a vehicle's size), so cars are born and removed
      // out of sight instead of popping in front of the player.
      camera.updateMatrixWorld();
      vehicleViewMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      vehicleFrustum.setFromProjectionMatrix(vehicleViewMatrix);
      const cellMeters = world.cellMeters;
      const player = explore?.car ?? null;
      stepVehicles(vehicleSim, world, dt, {
        // Walking or driving sits at street level, so ask for the middle crowd rather than the far one.
        zoom: explore ? VEHICLE_RULES.midZoom : rig.zoom,
        giveWay: player ? (cx, cz) => yieldsToPlayer(player, cx * cellMeters, cz * cellMeters) : undefined,
        visible: (cx, cz) => {
          vehicleSphere.center.set(cx * cellMeters - half, rig.targetY, cz * cellMeters - half);
          return vehicleFrustum.intersectsSphere(vehicleSphere);
        },
      });
      const poses = vehiclePoses(
        world,
        vehicleSim,
        (x, z) => ({ x: x - half, z: z - half }),
        (x, z) => groundAtScene(x - half, z - half),
      );
      // One count a shape, taken from the shapes themselves: adding a shape needs no second list.
      const counts = new Map<VehicleShape, number>();
      let wheels = 0;
      const ease = 1 - Math.exp(-Math.min(dt, 0.1) * 10);
      if (vehicleYaws.size > 4 * maxVehicles) vehicleYaws.clear();
      for (const pose of poses) {
        // Turn gradually towards the road direction so corners are not a hard snap.
        const before = vehicleYaws.get(pose.id);
        const yaw = before === undefined ? pose.yaw : easeAngle(before, pose.yaw, ease);
        vehicleYaws.set(pose.id, yaw);
        const entry = vehicleShapes.find((item) => item.shape === shapeOf(pose.kind)) ?? vehicleShapes[0];
        const index = counts.get(entry.shape) ?? 0;
        counts.set(entry.shape, index + 1);
        vehicleQuat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw);
        vehiclePos.set(pose.x, pose.y, pose.z);
        // Grow in / shrink out (never exactly zero, which would make the matrix singular).
        const grow = Math.max(0.001, pose.grow);
        const width = pose.width * grow;
        const height = pose.height * grow;
        const length = pose.length * grow;
        vehicleScale.set(width, height, length);
        vehicleMatrix.compose(vehiclePos, vehicleQuat, vehicleScale);
        entry.body.setMatrixAt(index, vehicleMatrix);
        entry.glass.setMatrixAt(index, vehicleMatrix);
        entry.lights.setMatrixAt(index, vehicleMatrix);
        entry.trim?.setMatrixAt(index, vehicleMatrix);
        // Private cars get a body colour from a bright palette (the data gives one dark colour per kind).
        const bodyColor = PRIVATE_KINDS.has(pose.kind) ? CAR_PALETTE[pose.id % CAR_PALETTE.length] : pose.color;
        vehicleColor.setHex(bodyColor);
        entry.body.setColorAt(index, vehicleColor);
        vehicleColor.setHex(CABIN_GLASS);
        entry.glass.setColorAt(index, vehicleColor);
        // The trim's own tints are the paint: the instance colour only leaves them alone.
        vehicleColor.setHex(0xffffff);
        entry.trim?.setColorAt(index, vehicleColor);
        // Brake lights: the red of the tail lamps is turned up (the lamps in front hardly change).
        vehicleColor.setRGB(pose.braking ? 2.6 : 0.7, 1, 1);
        entry.lights.setColorAt(index, vehicleColor);
        // Four wheels, round whatever the body size.
        const radius = (0.18 * pose.height + 0.05) * grow;
        vehicleScale.set(0.3 * grow, radius, radius);
        for (const side of [-1, 1]) {
          for (const end of [-1, 1]) {
            vehicleLocal.set(side * (width / 2 - 0.12 * grow), radius - 0.1 * grow, end * length * 0.31);
            vehicleLocal.applyQuaternion(vehicleQuat).add(vehiclePos);
            vehicleMatrix.compose(vehicleLocal, vehicleQuat, vehicleScale);
            vehicleWheels.setMatrixAt(wheels, vehicleMatrix);
            wheels += 1;
          }
        }
      }
      for (const entry of vehicleShapes) {
        const count = counts.get(entry.shape) ?? 0;
        for (const mesh of [entry.body, entry.glass, entry.lights, entry.trim]) {
          if (!mesh) continue;
          mesh.count = count;
          mesh.instanceMatrix.needsUpdate = true;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
        }
      }
      vehicleWheels.count = wheels;
      vehicleWheels.instanceMatrix.needsUpdate = true;
      if (poses.length > 0) needsDraw = true;
      const placed = signals.update(world, vehicleSim.time, (x, z, out) => out.set(x - half, groundAtScene(x - half, z - half) + 0.1, z - half));
      if (placed) needsDraw = true;
    };

    const rebuildChunk = (index: number) => {
      const cx = index % world.chunksPerSide;
      const cz = Math.floor(index / world.chunksPerSide);
      const ground = buildChunkMesh(world, cx, cz);
      const existing = chunkMeshes.get(index);
      if (existing) {
        existing.geometry.dispose();
        existing.geometry = toGeometry(ground);
      } else {
        const mesh = new THREE.Mesh(toGeometry(ground), groundMaterial);
        mesh.userData.chunk = index;
        mesh.receiveShadow = true;
        mesh.castShadow = true;
        chunkMeshes.set(index, mesh);
        groundGroup.add(mesh);
      }
      const waterData = buildWaterMesh(world, cx, cz);
      const water = waterMeshes.get(index);
      if (water) {
        water.geometry.dispose();
        waterGroup.remove(water);
        waterMeshes.delete(index);
      }
      if (waterData) {
        const mesh = new THREE.Mesh(toGeometry(waterData), waterMaterial);
        mesh.renderOrder = 2;
        waterMeshes.set(index, mesh);
        waterGroup.add(mesh);
      }
    };

    // ---- Trees (instanced, low-poly) ------------------------------------
    const maxTrees = Math.max(1, world.trees.length);
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 3, 5).translate(0, 1.5, 0);
    const coneGeo = new THREE.ConeGeometry(2.6, 7, 6).translate(0, 6, 0);
    const roundGeo = new THREE.IcosahedronGeometry(2.8, 0).translate(0, 5.2, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4a33, roughness: 1 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, maxTrees);
    const cones = new THREE.InstancedMesh(coneGeo, crownMat, maxTrees);
    const rounds = new THREE.InstancedMesh(roundGeo, crownMat.clone(), maxTrees);
    // The wind in the trees: a push in the scene's own direction, turned into each tree's space, that
    // grows with the height so the trunk stays planted.
    const swayTime = { value: 0 };
    const swayAmount = { value: 0 };
    for (const mesh of [trunks, cones, rounds]) {
      (mesh.material as THREE.Material).onBeforeCompile = (shader) => {
        shader.uniforms.uSwayTime = swayTime;
        shader.uniforms.uSway = swayAmount;
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nuniform float uSwayTime;\nuniform float uSway;')
          .replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            #ifdef USE_INSTANCING
              vec3 root = instanceMatrix[3].xyz;
              float gust = 0.6 + 0.4 * sin(uSwayTime * 0.31 + root.x * 0.008 + root.z * 0.005);
              float bend = uSway * gust * (sin(uSwayTime + root.x * 0.06 + root.z * 0.04) + 0.35 * sin(uSwayTime * 2.3 + root.z * 0.11));
              float lift = position.y / 9.0;
              vec3 push = vec3(1.0, 0.0, 0.35) * bend * lift * lift * 4.0;
              mat3 turn = mat3(instanceMatrix);
              transformed += transpose(turn) * push / dot(turn[0], turn[0]);
            #endif`,
          );
      };
      mesh.castShadow = true;
    }
    scene.add(trunks, cones, rounds);
    const matrix = new THREE.Matrix4();
    const quat = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const tint = new THREE.Color();
    const updateTrees = () => {
      let t = 0;
      let c = 0;
      let r = 0;
      for (const tree of world.trees) {
        const ix = Math.floor(tree.x);
        const iz = Math.floor(tree.z);
        if (world.isWater(ix, iz) || world.isBlockedCell(ix, iz)) continue;
        const h = world.heightAt(tree.x, tree.z);
        const s = 0.7 + tree.height * 0.35;
        pos.set(tree.x * m - half, h - 0.2, tree.z * m - half);
        quat.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, (tree.x * 13.1 + tree.z * 7.7) % 6.28);
        scale.set(s, s, s);
        matrix.compose(pos, quat, scale);
        trunks.setMatrixAt(t, matrix);
        t += 1;
        const shade = 0.75 + ((tree.x * 3.7 + tree.z * 1.3) % 1) * 0.3;
        if (tree.variant === 2) {
          rounds.setMatrixAt(r, matrix);
          rounds.setColorAt(r, tint.setRGB(0.36 * shade, 0.56 * shade, 0.27 * shade));
          r += 1;
        } else {
          cones.setMatrixAt(c, matrix);
          cones.setColorAt(c, tint.setRGB(0.2 * shade, 0.42 * shade, 0.25 * shade));
          c += 1;
        }
      }
      trunks.count = t;
      cones.count = c;
      rounds.count = r;
      trunks.instanceMatrix.needsUpdate = true;
      cones.instanceMatrix.needsUpdate = true;
      rounds.instanceMatrix.needsUpdate = true;
      if (cones.instanceColor) cones.instanceColor.needsUpdate = true;
      if (rounds.instanceColor) rounds.instanceColor.needsUpdate = true;
      trunks.computeBoundingSphere();
      cones.computeBoundingSphere();
      rounds.computeBoundingSphere();
    };

    // ---- Scenery (our own simple shapes, not player-built) --------------
    const sceneryGroup = new THREE.Group();
    scene.add(sceneryGroup);
    const sceneryMaterials: THREE.Material[] = [];
    const rebuildScenery = () => {
      needsDraw = true;
      for (const child of [...sceneryGroup.children]) {
        sceneryGroup.remove(child);
        if (child instanceof THREE.Mesh) child.geometry.dispose();
      }
      sceneryMaterials.splice(0).forEach((mat) => mat.dispose());
      for (const item of world.scenery) {
        if (item.removed) continue;
        const [wallColor, roofColor] = SCENERY_COLORS[item.id] ?? [0xd8cdb8, 0x7a4b3a];
        const wall = new THREE.MeshStandardMaterial({ color: wallColor, roughness: 0.9 });
        const roof = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.8, flatShading: true });
        sceneryMaterials.push(wall, roof);
        let base = -Infinity;
        for (let dx = 0; dx <= item.w; dx += 1) {
          for (let dz = 0; dz <= item.d; dz += 1) base = Math.max(base, world.cornerHeight(item.x + dx, item.z + dz));
        }
        const width = item.w * m * 0.8;
        const depth = item.d * m * 0.8;
        const tall = item.id === 'watchtower' ? 14 : 4.2;
        const body = new THREE.Mesh(new THREE.BoxGeometry(width, tall, depth), wall);
        const cxm = (item.x + item.w / 2) * m - half;
        const czm = (item.z + item.d / 2) * m - half;
        body.position.set(cxm, base + tall / 2, czm);
        const roofH = item.id === 'watchtower' ? 3 : 2.6;
        const roofGeo = new THREE.CylinderGeometry(0.01, 1, 1, 4, 1).rotateY(Math.PI / 4);
        roofGeo.scale(width * 0.78, roofH, depth * 0.78);
        const cap = new THREE.Mesh(roofGeo, roof);
        cap.position.set(cxm, base + tall + roofH / 2, czm);
        // A low plinth so the building sits on the ground even on a slight slope.
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(width * 1.06, 1.2, depth * 1.06), wall);
        plinth.position.set(cxm, base - 0.4, czm);
        for (const mesh of [plinth, body, cap]) {
          mesh.castShadow = true;
          mesh.receiveShadow = true;
        }
        sceneryGroup.add(plinth, body, cap);
      }
    };

    // ---- Hover preview (draped footprint + hatching) ---------------------
    const hatch = makeHatchTexture();
    const previewBaseMat = new THREE.MeshBasicMaterial({
      color: overlayColors(propsRef.current.colorMode ?? 'normal').ok,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      // Drawn on top so a red footprint stays visible under a building.
      depthTest: false,
    });
    const previewHatchMat = new THREE.MeshBasicMaterial({
      map: hatch,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      depthTest: false,
    });
    const previewBase = new THREE.Mesh(new THREE.BufferGeometry(), previewBaseMat);
    const previewHatch = new THREE.Mesh(new THREE.BufferGeometry(), previewHatchMat);
    previewBase.renderOrder = 5;
    previewHatch.renderOrder = 6;
    previewBase.visible = false;
    previewHatch.visible = false;
    // Second layer for a refused road drag: only the offending cells are red and hatched.
    const badBaseMat = new THREE.MeshBasicMaterial({
      color: overlayColors(propsRef.current.colorMode ?? 'normal').bad,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      depthTest: false,
    });
    const badBase = new THREE.Mesh(new THREE.BufferGeometry(), badBaseMat);
    const badHatch = new THREE.Mesh(new THREE.BufferGeometry(), previewHatchMat);
    badBase.renderOrder = 7;
    badHatch.renderOrder = 8;
    badBase.visible = false;
    badHatch.visible = false;
    // A faint grid around the hover marker while a road tool is armed (row C7). It is the footprint
    // grown by one cell on every side, so the marker sits in the middle of it whatever its width
    // (owner report 2026-11-16: a wide road's green square looked off-centre).

    const gridGeometry = new THREE.BufferGeometry();
    const gridMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28, depthWrite: false, depthTest: false });
    const localGrid = new THREE.LineSegments(gridGeometry, gridMat);
    localGrid.renderOrder = 4;
    localGrid.visible = false;
    // What the building in hand would reach, and the smoke it would make (play-test 9, 18, 99).
    const areaMeshes = (['reach', 'smoke', 'spots', 'had', 'gain'] as const).map((kind) => {
      const material = new THREE.MeshBasicMaterial({ color: AREA_COLORS[kind], transparent: true, opacity: AREA_OPACITY[kind], depthWrite: false, depthTest: false });
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
      mesh.renderOrder = kind === 'reach' ? 3 : 4;
      mesh.visible = false;
      return { kind, mesh, material };
    });
    let areaShown: unknown = null;
    const showArea = (area: PreviewResult['area'] | null) => {
      if (area === areaShown) return;
      areaShown = area;
      for (const { kind, mesh } of areaMeshes) {
        const tiles = area?.areas.find((item) => item.kind === kind)?.tiles ?? [];
        mesh.visible = tiles.length > 0;
        if (tiles.length === 0) continue;
        mesh.geometry.dispose();
        mesh.geometry = footprintGeometry(tiles);
      }
    };
    scene.add(previewBase, previewHatch, badBase, badHatch, localGrid, ...areaMeshes.map((item) => item.mesh));
    let previewKey = '';
    let gridKey = '';
    const footprintGeometry = (tiles: TileCoord[]) => {
      const data = buildFootprintMesh(world, tiles);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute('position', new THREE.BufferAttribute(data.positions, 3));
      geometry.setAttribute('uv', new THREE.BufferAttribute(data.uvs, 2));
      geometry.setIndex(new THREE.BufferAttribute(data.indices, 1));
      return geometry;
    };
    const showLocalGrid = (tiles: TileCoord[] | null) => {
      const frame = tiles ? previewFrame(tiles, world.size) : null;
      if (!frame) {
        localGrid.visible = false;
        gridKey = '';
        return;
      }
      const { x0, x1, z0, z1 } = frame;
      const key = `${world.revision}:${x0},${z0},${x1},${z1}`;
      if (key !== gridKey) {
        gridKey = key;
        const points: number[] = [];
        const at = (cx: number, cz: number) => [cx * m - half, world.cornerHeight(cx, cz) + 0.25, cz * m - half];
        for (let cx = x0; cx <= x1; cx += 1) {
          for (let cz = z0; cz < z1; cz += 1) points.push(...at(cx, cz), ...at(cx, cz + 1));
        }
        for (let cz = z0; cz <= z1; cz += 1) {
          for (let cx = x0; cx < x1; cx += 1) points.push(...at(cx, cz), ...at(cx + 1, cz));
        }
        gridGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(points), 3));
        gridGeometry.computeBoundingSphere();
      }
      localGrid.visible = true;
      needsDraw = true;
    };
    const showFootprint = (tiles: TileCoord[], allowed: boolean, neutral = false, bad: TileCoord[] = []) => {
      const partial = !allowed && !neutral && bad.length > 0;
      const mode = propsRef.current.colorMode ?? 'normal';
      const key = `${allowed}:${neutral}:${mode}:${world.revision}:${tiles.length}:${tiles[0]?.x},${tiles[0]?.z}:${tiles[tiles.length - 1]?.x},${tiles[tiles.length - 1]?.z}:${bad.length}:${bad[0]?.x},${bad[0]?.z}:${bad[bad.length - 1]?.x},${bad[bad.length - 1]?.z}`;
      if (key !== previewKey) {
        previewKey = key;
        const geometry = footprintGeometry(tiles);
        previewBase.geometry.dispose();
        previewBase.geometry = geometry;
        previewHatch.geometry = geometry;
        badBase.geometry.dispose();
        badBase.geometry = footprintGeometry(partial ? bad : []);
        badHatch.geometry = badBase.geometry;
      }
      const palette = overlayColors(mode);
      previewBaseMat.color.set(neutral || partial ? NEUTRAL : allowed ? palette.ok : palette.bad);
      badBaseMat.color.set(palette.bad);
      needsDraw = true;
      previewBase.visible = tiles.length > 0;
      previewHatch.visible = tiles.length > 0 && !allowed && !neutral && !partial;
      badBase.visible = partial;
      badHatch.visible = partial;
    };
    const hidePreview = () => {
      showArea(null);
      needsDraw = true;
      previewBase.visible = false;
      previewHatch.visible = false;
      badBase.visible = false;
      badHatch.visible = false;
      localGrid.visible = false;
    };

    // ---- Camera rig (metres) ------------------------------------------------
    const startScene = { x: (world.start.x + 0.5) * m - half, z: (world.start.z + 0.5) * m - half };
    const homeZoom = Math.min(CAMERA_LIMITS.maxZoom, Math.max(260, world.size * 2.4));
    const rig: Rig = {
      targetX: startScene.x,
      targetZ: startScene.z,
      targetY: world.heightAt(world.start.x + 0.5, world.start.z + 0.5),
      zoom: homeZoom,
      tilt: 48,
      yaw: Math.PI * 0.22,
    };
    // The scene is rebuilt when the graphics preset changes (by hand, or by the automatic drop on a slow
    // machine). The player keeps looking at the same place instead of being sent back to the start.
    const kept = lastView.get(world);
    if (kept) Object.assign(rig, kept);
    lastView.set(world, rig);
    let needsDraw = true;
    let lastZoomReport = 0;
    let lastZoom = rig.zoom;
    const groundAtScene = (x: number, z: number) => {
      const cx = (x + half) / m;
      const cz = (z + half) / m;
      const h = world.heightAt(cx, cz);
      const ix = Math.min(world.size - 1, Math.max(0, Math.floor(cx)));
      const iz = Math.min(world.size - 1, Math.max(0, Math.floor(cz)));
      return world.isWater(ix, iz) ? Math.max(h, world.waterLevelAt(ix, iz)) : h;
    };
    // ---- Walk and drive mode state (the rest of it sits below, after the camera helpers) ----
    interface ExplorePose {
      px: number;
      py: number;
      pz: number;
      lx: number;
      ly: number;
      lz: number;
      fov: number;
    }
    interface ExploreRuntime {
      cfg: ExploreConfig;
      walker: WalkerState | null;
      car: CarState | null;
      collider: WalkCollider | null;
      ambient: AmbientWalker[];
      ambientChars: Map<number, Character>;
      character: Character | null;
      characterLook: number;
      playerCar: PlayerCar | null;
      group: THREE.Group;
      rand: () => number;
      phase: 'in' | 'on' | 'out';
      t: number;
      from: ExplorePose;
      /** Mouse look since the last frame, in radians. */
      lookX: number;
      lookY: number;
      dragId: number | null;
      statusAt: number;
      lastEvent: ExploreEvent | null;
      pose: ExplorePose;
      command: ExploreCommand | null;
      /** Whole strides taken and seconds to the next engine pulse, for the sounds. */
      strides: number;
      engineIn: number;
    }
    let explore: ExploreRuntime | null = null;
    const applyRig = () => {
      if (explore) return;
      rig.zoom = clampZoom(rig.zoom);
      rig.tilt = clampTilt(rig.tilt);
      rig.targetX = clampTarget(rig.targetX + half, mapMeters) - half;
      rig.targetZ = clampTarget(rig.targetZ + half, mapMeters) - half;
      const wanted = groundAtScene(rig.targetX, rig.targetZ);
      rig.targetY += (wanted - rig.targetY) * 0.35;
      const tiltRad = (rig.tilt * Math.PI) / 180;
      const horizontal = Math.cos(tiltRad) * rig.zoom;
      const x = rig.targetX + Math.sin(rig.yaw) * horizontal;
      const z = rig.targetZ + Math.cos(rig.yaw) * horizontal;
      let y = rig.targetY + Math.sin(tiltRad) * rig.zoom;
      // Never dip under the ground (hud-toolbar aspect 3).
      const floor = groundAtScene(x, z) + CAMERA_LIMITS.minHeightAboveTerrainMeters + 1.5;
      if (y < floor) y = floor;
      camera.position.set(x, y, z);
      camera.lookAt(rig.targetX, rig.targetY, rig.targetZ);
      fitShadow(rig.targetX, rig.targetY, rig.targetZ, rig.zoom);
      needsDraw = true;
    };
    rig.targetY = groundAtScene(rig.targetX, rig.targetZ);
    /** Where the wheel is taking the zoom, and the ground point it keeps under the cursor. */
    let zoomGoal: { zoom: number; at: { x: number; z: number } | null } | null = null;
    /** The guide's demonstration: slide, turn, come closer, each there and back. Any touch of the map ends it. */
    let demo: { from: Rig; seconds: number } | null = null;
    const showMoves = () => {
      zoomGoal = null;
      demo = { from: { ...rig }, seconds: 0 };
    };
    const stepDemo = (dt: number): boolean => {
      if (!demo) return false;
      const { partSeconds, slideShare, turnDegrees, zoomShare } = motionRules.camera.demo;
      demo.seconds += dt;
      const part = Math.floor(demo.seconds / partSeconds);
      const swing = part > 2 ? 0 : Math.sin(((demo.seconds % partSeconds) / partSeconds) * Math.PI);
      const { from } = demo;
      const slide = part === 0 ? swing * from.zoom * slideShare : 0;
      rig.targetX = from.targetX + Math.cos(from.yaw) * slide;
      rig.targetZ = from.targetZ - Math.sin(from.yaw) * slide;
      rig.yaw = from.yaw + (part === 1 ? (swing * turnDegrees * Math.PI) / 180 : 0);
      rig.zoom = clampZoom(from.zoom * (part === 2 ? 1 - swing * zoomShare : 1));
      if (part > 2) {
        demo = null;
        propsRef.current.onLook?.();
      }
      return true;
    };
    const goHome = () => {
      // Only the place changes: the player keeps the height and the angle they work at (play-test 30).
      rig.targetX = startScene.x;
      rig.targetZ = startScene.z;
      applyRig();
    };

    const resize = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      renderer.setSize(width, height, false);
      needsDraw = true;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(mount);
    resize();
    applyRig();

    // ---- Walk and drive mode ------------------------------------------------------
    const smoothstep = (t: number) => {
      const x = Math.min(1, Math.max(0, t));
      return x * x * (3 - 2 * x);
    };
    /** Where the normal city camera sits, so leaving walk or drive mode flies back to it. */
    const rigPose = (): ExplorePose => {
      const tiltRad = (rig.tilt * Math.PI) / 180;
      const horizontal = Math.cos(tiltRad) * rig.zoom;
      const x = rig.targetX + Math.sin(rig.yaw) * horizontal;
      const z = rig.targetZ + Math.cos(rig.yaw) * horizontal;
      let y = rig.targetY + Math.sin(tiltRad) * rig.zoom;
      const floor = groundAtScene(x, z) + CAMERA_LIMITS.minHeightAboveTerrainMeters + 1.5;
      if (y < floor) y = floor;
      return { px: x, py: y, pz: z, lx: rig.targetX, ly: rig.targetY, lz: rig.targetZ, fov: 45 };
    };
    const currentPose = (): ExplorePose => {
      const look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(40).add(camera.position);
      return { px: camera.position.x, py: camera.position.y, pz: camera.position.z, lx: look.x, ly: look.y, lz: look.z, fov: camera.fov };
    };
    const setCameraPose = (pose: ExplorePose) => {
      camera.position.set(pose.px, pose.py, pose.pz);
      camera.lookAt(pose.lx, pose.ly, pose.lz);
      if (Math.abs(camera.fov - pose.fov) > 0.01) {
        camera.fov = pose.fov;
        camera.updateProjectionMatrix();
      }
    };
    const lerpPose = (a: ExplorePose, b: ExplorePose, t: number): ExplorePose => ({
      px: a.px + (b.px - a.px) * t,
      py: a.py + (b.py - a.py) * t,
      pz: a.pz + (b.pz - a.pz) * t,
      lx: a.lx + (b.lx - a.lx) * t,
      ly: a.ly + (b.ly - a.ly) * t,
      lz: a.lz + (b.lz - a.lz) * t,
      fov: a.fov + (b.fov - a.fov) * t,
    });
    const toScenePose = (pose: CameraPose): ExplorePose => {
      const px = pose.x - half;
      const pz = pose.z - half;
      const floor = exploreGroundY(world, pose.x, pose.z) + 0.5;
      return { px, py: Math.max(pose.y, floor), pz, lx: pose.lookX - half, ly: pose.lookY, lz: pose.lookZ - half, fov: pose.fov };
    };
    const exploreTarget = (rt: ExploreRuntime): ExplorePose => {
      const live = propsRef.current.explore ?? rt.cfg;
      if (rt.walker) return toScenePose(walkCamera(rt.walker, live.comfort));
      if (rt.car) return toScenePose(carCamera(rt.car));
      return rt.pose;
    };
    const applyAppearance = (rt: ExploreRuntime) => {
      const live = propsRef.current.explore ?? rt.cfg;
      if (rt.walker && rt.characterLook !== live.look) {
        if (rt.character) {
          rt.group.remove(rt.character.group);
          rt.character.dispose();
        }
        rt.character = buildCharacter(live.look);
        rt.characterLook = live.look;
        rt.group.add(rt.character.group);
      }
      if (rt.playerCar) rt.playerCar.setColour(live.colour);
    };
    const finishExplore = () => {
      const rt = explore;
      if (!rt) return;
      scene.remove(rt.group);
      rt.character?.dispose();
      rt.playerCar?.dispose();
      for (const c of rt.ambientChars.values()) c.dispose();
      explore = null;
      camera.near = 0.5;
      camera.fov = 45;
      camera.updateProjectionMatrix();
      delete mount.dataset.exploreMode;
      delete mount.dataset.exploreAt;
      delete mount.dataset.exploreEvents;
      delete mount.dataset.explorePeople;
      applyRig();
    };
    const setExplore = (cfg: ExploreConfig | null) => {
      if (cfg) {
        if (explore && explore.phase !== 'out' && explore.cfg.signal === cfg.signal) {
          explore.cfg = cfg;
          applyAppearance(explore);
          return;
        }
        if (explore) finishExplore();
        const rt: ExploreRuntime = {
          cfg,
          walker: null,
          car: null,
          collider: null,
          ambient: [],
          ambientChars: new Map(),
          character: null,
          characterLook: -1,
          playerCar: null,
          group: new THREE.Group(),
          rand: makeRandomForScene(cfg.signal + 11),
          phase: 'in',
          t: propsRef.current.reducedMotion ? 1 : 0,
          from: currentPose(),
          lookX: 0,
          lookY: 0,
          dragId: null,
          statusAt: 0,
          lastEvent: null,
          pose: currentPose(),
          command: null,
          strides: 0,
          engineIn: 0,
        };
        if (cfg.mode === 'walk') {
          rt.walker = createWalker(world, cfg.spot);
          rt.collider = buildWalkCollider(world);
        } else {
          rt.car = createCar(world, cfg.spot, cfg.carId, cfg.colour);
          rt.playerCar = buildPlayerCar(cfg.carId, cfg.colour);
          rt.group.add(rt.playerCar.group);
        }
        scene.add(rt.group);
        explore = rt;
        applyAppearance(rt);
        camera.near = 0.3;
        camera.updateProjectionMatrix();
        mount.dataset.exploreMode = cfg.mode;
        flight = null;
        needsDraw = true;
        return;
      }
      if (explore && explore.phase !== 'out') {
        explore.phase = 'out';
        explore.t = propsRef.current.reducedMotion ? 1 : 0;
        explore.from = currentPose();
      }
    };
    /** The keyboard, the touch controls and the mouse look, merged into one input for this frame. */
    const readExploreInput = (rt: ExploreRuntime, dt: number): ExploreInput => {
      const axes = cameraAxes();
      const has = (a: string, b: string) => keys.has(a) || keys.has(b);
      let moveY = (has(axes.forward, 'arrowup') ? 1 : 0) - (has(axes.back, 'arrowdown') ? 1 : 0);
      let moveX = (has(axes.right, 'arrowright') ? 1 : 0) - (has(axes.left, 'arrowleft') ? 1 : 0);
      const touch = propsRef.current.exploreInput?.current;
      if (touch) {
        moveY += touch.moveY;
        moveX += touch.moveX;
      }
      moveY = Math.max(-1, Math.min(1, moveY));
      moveX = Math.max(-1, Math.min(1, moveX));
      let lookX = rt.lookX;
      if (rt.walker) {
        lookX += ((keys.has(axes.rotateRight) ? 1 : 0) - (keys.has(axes.rotateLeft) ? 1 : 0)) * WALK.camera.lookSpeed * dt;
      }
      const input: ExploreInput = {
        moveY,
        moveX,
        run: keys.has('shift') || Boolean(touch?.run),
        brake: keys.has(' ') || Boolean(touch?.brake),
        lookX,
        lookY: rt.lookY,
      };
      rt.lookX = 0;
      rt.lookY = 0;
      return input;
    };
    const stepExplore = (dt: number, now: number) => {
      const rt = explore;
      if (!rt) return;
      const live = propsRef.current.explore ?? rt.cfg;
      const cmdRef = propsRef.current.exploreCommand;
      const command = rt.command ?? cmdRef?.current ?? null;
      rt.command = null;
      if (cmdRef) cmdRef.current = null;
      const input = rt.phase === 'on' ? readExploreInput(rt, dt) : emptyInput();
      let event: ExploreEvent | null = null;
      if (rt.walker && rt.collider) {
        if (rt.phase !== 'on') {
          rt.lookX = 0;
          rt.lookY = 0;
        }
        event = stepWalker(world, rt.collider, rt.walker, input, dt);
        stepAmbient(world, rt.ambient, rt.walker, dt, rt.rand);
        // One drawn person for each walker nearby; the character itself is the player.
        const seen = new Set<number>();
        for (const person of rt.ambient) {
          seen.add(person.id);
          let c = rt.ambientChars.get(person.id);
          if (!c) {
            c = buildCharacter(person.look);
            rt.ambientChars.set(person.id, c);
            rt.group.add(c.group);
          }
          c.group.position.set(person.x - half, person.y, person.z - half);
          c.group.rotation.y = person.yaw;
          c.animate(person.phase, 1.4);
        }
        for (const [id, c] of rt.ambientChars) {
          if (seen.has(id)) continue;
          rt.group.remove(c.group);
          c.dispose();
          rt.ambientChars.delete(id);
        }
        if (rt.character) {
          rt.character.group.position.set(rt.walker.x - half, rt.walker.y, rt.walker.z - half);
          rt.character.group.rotation.y = rt.walker.yaw;
          rt.character.animate(rt.walker.phase, rt.walker.speed);
        }
      } else if (rt.car && rt.playerCar) {
        if (command === 'reset') resetCar(world, rt.car);
        if (command === 'camera') toggleCarCamera(rt.car);
        event = stepCar(world, rt.car, input, dt, live.assist);
        rt.playerCar.group.rotation.order = 'YXZ';
        rt.playerCar.group.position.set(rt.car.x - half, rt.car.y, rt.car.z - half);
        rt.playerCar.group.rotation.y = rt.car.yaw;
        rt.playerCar.group.rotation.x = -rt.car.pitch;
      }
      // Sounds: a footstep for each stride (softer on grass) and an engine pulse that climbs with speed.
      if (rt.phase === 'on') {
        if (rt.walker) {
          const strides = Math.floor(rt.walker.phase / Math.PI);
          if (strides !== rt.strides && rt.walker.speed > 0.5) {
            const cell = world.cellIndex(Math.floor(rt.walker.x / m), Math.floor(rt.walker.z / m));
            propsRef.current.onExploreSound?.(world.roadCells.has(cell) ? 'stepRoad' : 'stepGrass');
          }
          rt.strides = strides;
        } else if (rt.car) {
          rt.engineIn -= dt;
          if (rt.engineIn <= 0) {
            rt.engineIn = 0.14;
            const share = Math.abs(rt.car.speed) / Math.max(1, topSpeedMs(carDef(rt.car.carId)));
            propsRef.current.onExploreSound?.(share > 0.66 ? 'engineHigh' : share > 0.25 ? 'engineMid' : 'engineLow');
          }
        }
      }
      // Camera: fly down, follow, or fly back.
      const target = exploreTarget(rt);
      if (rt.phase === 'in') {
        rt.t = Math.min(1, rt.t + dt / Math.max(0.01, EXPLORE.flySeconds));
        rt.pose = lerpPose(rt.from, target, smoothstep(rt.t));
        if (rt.t >= 1) rt.phase = 'on';
      } else if (rt.phase === 'out') {
        rt.t = Math.min(1, rt.t + dt / Math.max(0.01, EXPLORE.flySeconds));
        rt.pose = lerpPose(rt.from, rigPose(), smoothstep(rt.t));
        if (rt.t >= 1) {
          setCameraPose(rt.pose);
          finishExplore();
          return;
        }
      } else {
        rt.pose = target;
      }
      setCameraPose(rt.pose);
      fitShadow(rt.pose.lx, rt.pose.ly, rt.pose.lz, 70);
      needsDraw = true;
      if (event) rt.lastEvent = event;
      if (now - rt.statusAt >= 160 || event) {
        rt.statusAt = now;
        const tracked = rt.walker ?? rt.car;
        if (tracked) {
          mount.dataset.exploreAt = `${(tracked.x / m).toFixed(2)},${(tracked.z / m).toFixed(2)}`;
          mount.dataset.exploreEvents = String(tracked.eventCount);
          mount.dataset.explorePeople = String(rt.ambient.length);
        }
        propsRef.current.onExploreStatus?.({
          mode: rt.cfg.mode,
          flying: rt.phase !== 'on',
          speedKph: rt.car ? speedometerKph(rt.car.speed) : 0,
          camera: rt.car?.camera ?? 'chase',
          event: tracked ? tracked.lastEvent : null,
          eventCount: tracked ? tracked.eventCount : 0,
        });
      }
    };

    // ---- Picking --------------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pickAt = (clientX: number, clientY: number): { x: number; z: number } | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      const { origin, direction } = raycaster.ray;
      return rayHitTerrain(world, origin, direction);
    };
    /** The pointer is below the horizon: ground (or sea) exists there even where the map ends. */
    const pointsAtGround = (clientX: number, clientY: number): boolean => {
      const rect = renderer.domElement.getBoundingClientRect();
      ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camera);
      return raycaster.ray.direction.y < -0.02;
    };
    const tileAt = (clientX: number, clientY: number): TileCoord | null => {
      const hit = pickAt(clientX, clientY);
      if (!hit) return null;
      const x = Math.floor(hit.x);
      const z = Math.floor(hit.z);
      if (x < 0 || z < 0 || x >= world.size || z >= world.size) return null;
      return { x, z };
    };

    const pointer = { x: 0, y: 0, inside: false };
    /** True when the element under the pointer is a panel or button, not the map. */
    const overUi = (clientX: number, clientY: number): boolean => {
      const el = document.elementFromPoint(clientX, clientY);
      return !!el && el !== renderer.domElement && !renderer.domElement.contains(el) && !el.closest('[data-testid="city-canvas"]');
    };
    const refreshPreview = () => {
      const p = propsRef.current;
      const tool = p.armedTool;
      if (!tool || !pointer.inside) {
        hidePreview();
        p.onPreview(null, pointer.x, pointer.y);
        return;
      }
      // While a stroke is held, a pointer over a panel or off the map keeps the last map tile.
      const holding = dragging === 'stroke' && strokeTile;
      if (holding && overUi(pointer.x, pointer.y)) {
        hidePreview();
        p.onPreview(null, pointer.x, pointer.y);
        return;
      }
      let tile = tileAt(pointer.x, pointer.y);
      if (!tile && holding) tile = strokeTile;
      if (!tile) {
        // Over the ground but past the map edge: red, with the reason (P2-B-05). Sky: nothing.
        hidePreview();
        if (pointsAtGround(pointer.x, pointer.y) && !overUi(pointer.x, pointer.y)) {
          p.onPreview({ tool, tiles: [], allowed: false, reasonKey: 'msg.place.outOfBounds' }, pointer.x, pointer.y);
        } else {
          p.onPreview(null, pointer.x, pointer.y);
        }
        return;
      }
      const result = p.getPreview(tool, tile);
      if (result.quiet) {
        hidePreview();
        p.onPreview(null, pointer.x, pointer.y);
        return;
      }
      const footprint = result.tiles.length ? result.tiles : [tile];
      showFootprint(footprint, result.allowed, Boolean(result.road?.noop), result.badTiles);
      showLocalGrid(isRoadTool(tool) ? footprint : null);
      // Also over ground that is taken: the player is looking for the right spot, not standing on it.
      showArea(result.area ?? null);
      p.onPreview(result, pointer.x, pointer.y);
    };

    // ---- Input ------------------------------------------------------------
    const keys = new Set<string>();
    const mods: StrokeModifiers = { shift: false, alt: false, ctrl: false };
    const readMods = (event: { shiftKey: boolean; altKey: boolean; ctrlKey: boolean; metaKey: boolean }) => {
      mods.shift = event.shiftKey;
      mods.alt = event.altKey;
      mods.ctrl = event.ctrlKey || event.metaKey;
      return { ...mods };
    };
    type Drag = 'none' | 'rotate' | 'pan' | 'stroke' | 'touch';
    let dragging: Drag = 'none';
    let rmbMoved = 0;
    let last = { x: 0, y: 0 };
    let velocity = { x: 0, z: 0 };
    /** When the last pan move arrived: a hand that has stopped must not fling the map on release. */
    let pannedAt = 0;
    /** Metres this pan has moved so far: the glide after it may never be a throw. */
    let panned = 0;
    let strokeTile: TileCoord | null = null;
    const touches = new Map<number, { x: number; y: number }>();
    let pinch: { distance: number; angle: number; mid: { x: number; y: number } } | null = null;

    const panBy = (dx: number, dy: number) => {
      const factor = rig.zoom * 0.0016;
      const mx = (Math.cos(rig.yaw) * dx + Math.sin(rig.yaw) * dy) * factor;
      const mz = (-Math.sin(rig.yaw) * dx + Math.cos(rig.yaw) * dy) * factor;
      rig.targetX -= mx;
      rig.targetZ -= mz;
      // Metres a second, smoothed over the last few moves, so the glide after a pan matches the hand.
      const at = performance.now();
      const seconds = Math.max(0.004, Math.min(0.1, (at - pannedAt) / 1000));
      pannedAt = at;
      panned += Math.hypot(mx, mz);
      velocity = { x: velocity.x * 0.5 - (mx / seconds) * 0.5, z: velocity.z * 0.5 - (mz / seconds) * 0.5 };
    };

    const pinchState = () => {
      const pts = [...touches.values()];
      const dx = pts[1].x - pts[0].x;
      const dy = pts[1].y - pts[0].y;
      return {
        distance: Math.max(1, Math.hypot(dx, dy)),
        angle: Math.atan2(dy, dx),
        mid: { x: (pts[0].x + pts[1].x) / 2, y: (pts[0].y + pts[1].y) / 2 },
      };
    };

    /** The sign under a point of the page: a problem before building work. */
    const signAt = (x: number, y: number) => {
      const box = renderer.domElement.getBoundingClientRect();
      const at = [x - box.left, y - box.top, camera, box.width, box.height] as const;
      return pinLayer.hit(...at) ?? siteLayer.hit(...at);
    };
    let touched = false;
    /** A drag this long (pixels) is a look around; less is a click with an unsteady hand. */
    const LOOK_DRAG = 6;
    const looked = () => propsRef.current.onLook?.();

    const onPointerMove = (event: PointerEvent) => {
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.inside = true;
      if (explore) {
        // Walk mode looks round with a drag (any button, or one finger); drive mode has no free look.
        if (explore.dragId === event.pointerId) {
          if (explore.walker) {
            explore.lookX += (event.clientX - last.x) * 0.0045;
            explore.lookY += (event.clientY - last.y) * 0.0035;
          }
          last = { x: event.clientX, y: event.clientY };
        }
        return;
      }
      readMods(event);
      if (event.pointerType !== 'touch') propsRef.current.signs?.hover(dragging === 'none' && !propsRef.current.armedTool ? signAt(event.clientX, event.clientY) : null);
      // A second button pressed while a road drag is held cancels it (the browser sends no pointerdown for it).
      if (
        dragging === 'stroke' &&
        (isRoadTool(propsRef.current.armedTool) || propsRef.current.armedTool === 'bulldoze') &&
        (event.buttons & 2) !== 0
      ) {
        propsRef.current.onStrokeAbort();
        dragging = 'none';
        strokeTile = null;
        refreshPreview();
        return;
      }
      if (event.pointerType === 'touch' && touches.has(event.pointerId)) {
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size >= 2 && pinch) {
          const next = pinchState();
          rig.zoom = clampZoom(rig.zoom * (pinch.distance / next.distance));
          rig.yaw -= next.angle - pinch.angle;
          panBy(next.mid.x - pinch.mid.x, next.mid.y - pinch.mid.y);
          pinch = next;
          applyRig();
          looked();
          return;
        }
      }
      const dx = event.clientX - last.x;
      const dy = event.clientY - last.y;
      if (dragging === 'rotate') {
        rmbMoved += Math.abs(dx) + Math.abs(dy);
        rig.yaw -= dx * 0.005;
        rig.tilt = clampTilt(rig.tilt + dy * 0.2);
        last = { x: event.clientX, y: event.clientY };
        applyRig();
        if (rmbMoved >= LOOK_DRAG) looked();
        return;
      }
      if (dragging === 'pan' || dragging === 'touch') {
        panBy(dx, dy);
        last = { x: event.clientX, y: event.clientY };
        applyRig();
        if (Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) >= LOOK_DRAG) looked();
        return;
      }
      if (dragging === 'stroke') {
        const tile = tileAt(event.clientX, event.clientY);
        if (tile) strokeTile = tile;
      }
      refreshPreview();
    };

    let downAt = { x: 0, y: 0 };
    const onPointerDown = (event: PointerEvent) => {
      touched = event.pointerType === 'touch';
      downAt = { x: event.clientX, y: event.clientY };
      last = { x: event.clientX, y: event.clientY };
      if (explore) {
        explore.dragId = event.pointerId;
        renderer.domElement.setPointerCapture(event.pointerId);
        return;
      }
      velocity = { x: 0, z: 0 };
      demo = null;
      panned = 0;
      readMods(event);
      renderer.domElement.setPointerCapture(event.pointerId);
      if (event.pointerType === 'touch') {
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size >= 2) {
          if (dragging === 'stroke') propsRef.current.onStrokeEnd(strokeTile);
          dragging = 'touch';
          pinch = pinchState();
          return;
        }
      }
      const tool = propsRef.current.armedTool;
      if (event.button === 2) {
        dragging = 'rotate';
        rmbMoved = 0;
      } else if (event.button === 1 || (event.button === 0 && keys.has(' '))) {
        dragging = 'pan';
      } else if (
        event.button === 0 &&
        tool &&
        (isTerrainTool(tool) ||
          isRoadTool(tool) ||
          isZoneTool(tool) ||
          tool === 'bulldoze' ||
          tool === PLACE_TOOL ||
          tool === POWER_LINE_TOOL ||
          tool === POWER_PLACE_TOOL ||
          tool === PARK_AREA_TOOL ||
          tool === SURFACE_TOOL ||
          tool === DISTRICT_TOOL)
      ) {
        const tile = tileAt(event.clientX, event.clientY);
        if (tile && propsRef.current.onStrokeStart(tile, { ...mods })) {
          dragging = 'stroke';
          strokeTile = tile;
        }
        refreshPreview();
      } else if (event.button === 0 && !tool && event.pointerType === 'touch') {
        dragging = 'touch';
      } else if (event.button === 0 && !tool) {
        dragging = 'pan';
      }
    };

    const endPointer = (event: PointerEvent) => {
      if (explore) {
        if (explore.dragId === event.pointerId) explore.dragId = null;
        if (renderer.domElement.hasPointerCapture(event.pointerId)) renderer.domElement.releasePointerCapture(event.pointerId);
        return;
      }
      touches.delete(event.pointerId);
      if (touches.size < 2) pinch = null;
      if (renderer.domElement.hasPointerCapture(event.pointerId)) {
        renderer.domElement.releasePointerCapture(event.pointerId);
      }
      if (dragging === 'stroke') {
        // Letting go over a panel drops a road or bulldoze drag instead of acting behind it (P2-B-09).
        if (
          (isRoadTool(propsRef.current.armedTool) ||
            propsRef.current.armedTool === 'bulldoze' ||
            propsRef.current.armedTool === PLACE_TOOL ||
            propsRef.current.armedTool === POWER_PLACE_TOOL ||
            propsRef.current.armedTool === POWER_LINE_TOOL ||
            propsRef.current.armedTool === PARK_AREA_TOOL ||
            propsRef.current.armedTool === SURFACE_TOOL ||
            propsRef.current.armedTool === DISTRICT_TOOL ||
            isZoneTool(propsRef.current.armedTool)) &&
          overUi(event.clientX, event.clientY)
        ) {
          propsRef.current.onStrokeAbort(true);
        } else {
          propsRef.current.onStrokeEnd(strokeTile);
        }
        strokeTile = null;
      }
      if (dragging === 'rotate' && rmbMoved < LOOK_DRAG) propsRef.current.onCancel();
      velocity = performance.now() - pannedAt > PAN_RELEASE_MS ? { x: 0, z: 0 } : capGlide(velocity, panned);
      dragging = 'none';
      refreshPreview();
    };

    const onPointerLeave = () => {
      pointer.inside = false;
      propsRef.current.signs?.hover(null);
      if (dragging === 'none') refreshPreview();
    };

    const onClick = (event: MouseEvent) => {
      if (explore) return;
      const tool = propsRef.current.armedTool;
      // With nothing in hand a plain click asks "what is this?" (the supply card), unless the pointer
      // was dragged to pan the map.
      if (!tool) {
        if (dragging !== 'none' || Math.hypot(event.clientX - downAt.x, event.clientY - downAt.y) > 5) return;
        // A pin is a button: one building opens its card, a joined pin flies closer (a smoke pin opens its nearest home).
        const box = renderer.domElement.getBoundingClientRect();
        const pin = pinLayer.hit(event.clientX - box.left, event.clientY - box.top, camera, box.width, box.height);
        const site = pin ? null : siteLayer.hit(event.clientX - box.left, event.clientY - box.top, camera, box.width, box.height);
        // A finger has no hover, so its first tap reads the sign and the second one acts.
        if (touched && (pin ?? site) && propsRef.current.signs?.tap((pin ?? site)!, box.width <= 700)) return;
        if (site && fliesCloser(site)) {
          goTo(site.x, site.z, Math.max(120, rig.zoom / 2));
          return;
        }
        if (site) {
          propsRef.current.onTileClick({ x: Math.floor(site.x), z: Math.floor(site.z) }, readMods(event));
          return;
        }
        if (pin && fliesCloser(pin)) {
          goTo(pin.x, pin.z, Math.max(120, rig.zoom / 2));
          return;
        }
        // One of the small figures: it answers, and the building behind it stays closed.
        if (!pin && fun?.click(event.clientX - box.left, event.clientY - box.top, camera, box.width, box.height)) return;
        const pinned = pin ? (pin.plantId ? world.utilities.find((record) => record.id === pin.plantId) : world.buildingById(pin.buildingId)) : null;
        const tile = pinned ? pinned.cells[0] : tileAt(event.clientX, event.clientY);
        if (tile) propsRef.current.onTileClick(tile, readMods(event));
        return;
      }
      // A bulldoze drag ends through the stroke path, so the click that follows must not act again.
      if (isTerrainTool(tool) || isRoadTool(tool) || tool === 'bulldoze' || tool === POWER_LINE_TOOL) return;
      const tile = tileAt(event.clientX, event.clientY);
      if (tile) propsRef.current.onTileClick(tile, readMods(event));
    };

    const onContextMenu = (event: MouseEvent) => event.preventDefault();

    // Double-click a building: fly the camera to it (hud-toolbar aspect 2).
    let flight: { x: number; z: number; zoom: number } | null = null;
    /** Fly the camera to a map cell at a zoom (the fire alert's Show button). */
    const goTo = (x: number, z: number, zoom: number, lift = 0, side = 0) => {
      zoomGoal = null;
      // `lift` moves the spot up the screen by a share of the distance, clear of a card below it;
      // `side` moves it to the left, clear of a panel in the middle.
      flight = { x: x * m - half + (Math.sin(rig.yaw) * lift + Math.cos(rig.yaw) * side) * zoom, z: z * m - half + (Math.cos(rig.yaw) * lift - Math.sin(rig.yaw) * side) * zoom, zoom };
    };
    const onDoubleClick = (event: MouseEvent) => {
      if (explore || propsRef.current.armedTool) return;
      const tile = tileAt(event.clientX, event.clientY);
      if (!tile || !world.occupantAt(tile.x, tile.z)) return;
      const occupant = world.occupantAt(tile.x, tile.z);
      const item = occupant?.kind === 'scenery' ? world.sceneryById(occupant.id) : undefined;
      const cx = item ? item.x + item.w / 2 : tile.x + 0.5;
      const cz = item ? item.z + item.d / 2 : tile.z + 0.5;
      flight = { x: cx * m - half, z: cz * m - half, zoom: 120 };
    };

    /** Take `share` (0 to 1) of the way that is left. */
    const stepZoom = (share: number) => {
      if (!zoomGoal) return;
      const before = rig.zoom;
      const done = share >= 1 || Math.abs(zoomGoal.zoom - before) < before * 0.002;
      const next = done ? zoomGoal.zoom : before + (zoomGoal.zoom - before) * share;
      if (zoomGoal.at) {
        const pull = 1 - next / before;
        rig.targetX += (zoomGoal.at.x - rig.targetX) * pull;
        rig.targetZ += (zoomGoal.at.z - rig.targetZ) * pull;
      }
      rig.zoom = next;
      if (done) zoomGoal = null;
      applyRig();
      refreshPreview();
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (explore) return;
      demo = null;
      const tool = propsRef.current.armedTool;
      if (tool && isTerrainTool(tool) && (event.shiftKey || event.altKey)) {
        const delta = event.deltaY || event.deltaX;
        propsRef.current.onBrushWheel(event.shiftKey ? 'size' : 'strength', delta < 0 ? 1 : -1);
        refreshPreview();
        return;
      }
      // Zoom toward the point under the cursor, eased so a notched wheel glides instead of jumping.
      const wanted = clampZoom((zoomGoal?.zoom ?? rig.zoom) * Math.exp(event.deltaY * 0.0012));
      const hit = pickAt(event.clientX, event.clientY);
      flight = null;
      zoomGoal = { zoom: wanted, at: hit ? { x: hit.x * m - half, z: hit.z * m - half } : null };
      if (propsRef.current.reducedMotion) stepZoom(1);
      looked();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      // A shortcut (Cmd+S, Ctrl+Z) is not a camera key. macOS never sends the letter's keyup while Cmd is
      // down, so a letter added here would scroll the map until it was pressed again.
      if (event.metaKey || event.ctrlKey) {
        keys.clear();
        readMods(event);
        return;
      }
      // A dialog (the pause menu, the car picker) owns the keyboard: the map behind it stays put.
      if (document.querySelector('[aria-modal="true"]')) {
        keys.clear();
        return;
      }
      keys.add(event.key.toLowerCase());
      if (explore) {
        // Space and the arrows steer the car or the walker, never the page.
        if (event.key === ' ' || event.key.startsWith('Arrow')) event.preventDefault();
        if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey) {
          const key = event.key.toLowerCase();
          if (key === 'r') explore.command = 'reset';
          if (key === 'c') explore.command = 'camera';
        }
      }
      readMods(event);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      keys.delete(event.key.toLowerCase());
      readMods(event);
    };
    const onBlur = () => keys.clear();

    const canvas = renderer.domElement;
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('click', onClick);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('dblclick', onDoubleClick);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);

    // ---- Lighting by time of day -----------------------------------------
    // Light changes smoothly through dawn and dusk (it used to jump), and the night is a readable
    // dark blue moonlight, lit by the lamps and windows.
    const smooth = (from: number, to: number, value: number) => {
      const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
      return t * t * (3 - 2 * t);
    };
    const nightColor = new THREE.Color(balance.light.nightBack);
    const dayColor = new THREE.Color(0xa9cfe0);
    const warmColor = new THREE.Color(0xd9a77c);
    const daySun = new THREE.Color(0xfff0d2);
    const duskSun = new THREE.Color(0xffc890);
    const moonColor = new THREE.Color(0x8fb0ff);
    const daySky = new THREE.Color(0xeef4ff);
    const moonSky = new THREE.Color(0x7f9be0);
    const mixed = new THREE.Color();
    const setLight = (clock: ClockState) => {
      const preset = clock.fixedPreset;
      const minute = clock.minute;
      let day: number;
      let warmth: number;
      if (preset) {
        day = preset === 'night' ? 0 : preset === 'evening' ? 0.55 : 1;
        warmth = preset === 'evening' ? 1 : 0;
      } else {
        day = smooth(300, 420, minute) * (1 - smooth(1080, 1260, minute));
        // Warm light at both ends of the day, strongest at sunset.
        warmth = Math.max(smooth(1020, 1140, minute) * (1 - smooth(1140, 1260, minute)), smooth(300, 360, minute) * (1 - smooth(360, 450, minute)));
      }
      mixed.copy(nightColor).lerp(dayColor, day).lerp(warmColor, warmth * 0.75);
      (scene.background as THREE.Color).copy(mixed);
      scene.fog?.color.copy(mixed);
      // Moonlight, not darkness: a player must be able to build at night (play-test 2026-12-27).
      const { sun: sunRule, sky: skyRule } = balance.light;
      sun.intensity = sunRule.night + (sunRule.day - sunRule.night) * day - 0.6 * warmth * day;
      sun.color.copy(moonColor).lerp(warmth > 0.5 ? duskSun : daySun, day);
      hemi.intensity = skyRule.night + (skyRule.day - skyRule.night) * day;
      hemi.color.copy(moonSky).lerp(daySky, day);
      // Street lamps and windows come on through dusk and off again after dawn (day-night §2).
      nightStrength.value = glowStrength(clock);
      daylight = 1 - nightStrength.value;
      needsDraw = true;
    };

    // ---- Test/debug hook: screen position of a cell (used by browser tests) ----
    const projector = new THREE.Vector3();
    const debug = {
      project: (cx: number, cz: number) => {
        projector.set(cx * m - half, world.heightAt(cx, cz), cz * m - half).project(camera);
        const rect = canvas.getBoundingClientRect();
        return { x: rect.left + ((projector.x + 1) / 2) * rect.width, y: rect.top + ((1 - projector.y) / 2) * rect.height };
      },
      world,
      rig,
      /** How many cars and buses are on screen (browser tests, and the developer panel one day). */
      vehicles: () => vehicleTotals(vehicleSim),
      cars: () => vehicleSim.vehicles.map((car) => ({ id: car.id, x: car.x, z: car.z, speed: car.speed, lane: car.lane, node: car.link.to.id, edge: car.link.edgeId, crossing: car.crossing?.node.id ?? null })),
      signals: () => signals.states(vehicleSim.time),
      /** Which junction sits on a cell (browser tests of the control card). */
      junctionAt: (cx: number, cz: number) => {
        const nodeId = junctionAtCell(world, world.cellIndex(cx, cz));
        const cell = nodeId ? nodeCell(world, nodeId) : null;
        return { nodeId, cell: cell === null ? null : world.cellFromIndex(cell) };
      },
      /** What is moving besides the traffic (browser tests of the animations). */
      motion: () => ({ ...cityMotion.counts(), people: crowd.count(), reach: reachRing.visible(), sway: swayAmount.value, trees: trunks.count }),
      /** The small figures (browser tests of the fun layer). */
      fun: () => fun,
      /** How the grown buildings are drawn: how many, at how many triangles (tests and measurements). */
      models: () => cityModels.stats(),
      camera: () => ({ x: camera.position.x, y: camera.position.y, z: camera.position.z }),
      /**
       * Read the frame that is drawn right now (browser tests of the night lights): how bright it is,
       * and how many of its pixels are lit warm. The rectangle is in canvas CSS pixels; the draw and
       * the read happen in one go, so the buffer is still there.
       */
      frame: (x: number, y: number, w: number, h: number) => {
        renderer.render(scene, camera);
        const temp = document.createElement('canvas');
        temp.width = Math.max(1, w);
        temp.height = Math.max(1, h);
        const ctx = temp.getContext('2d');
        if (!ctx) return null;
        const scale = renderer.domElement.width / Math.max(1, renderer.domElement.getBoundingClientRect().width);
        ctx.drawImage(renderer.domElement, x * scale, y * scale, w * scale, h * scale, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, temp.width, temp.height).data;
        let max = 0;
        let warm = 0;
        let sum = 0;
        const points: Array<[number, number]> = [];
        for (let i = 0; i < data.length; i += 4) {
          const l = 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
          sum += l;
          if (l > max) max = l;
          if (data[i] > 170 && data[i + 1] > 120 && data[i] - data[i + 2] > 25) {
            warm += 1;
            if (points.length < 60) points.push([(i / 4) % temp.width, Math.floor(i / 4 / temp.width)]);
          }
        }
        return {
          max: Math.round(max),
          mean: Math.round(sum / (temp.width * temp.height)),
          warm,
          pixels: temp.width * temp.height,
          points,
        };
      },
      /** The night-light meshes: how many panels each holds and how strongly they are switched on. */
      nightLights: () => ({
        road: roadNight.geometry.getAttribute('position')?.count ?? 0,
        decor: decorNight.geometry.getAttribute('position')?.count ?? 0,
        building: buildingNight.geometry.getAttribute('position')?.count ?? 0,
        strength: nightStrength.value,
      }),
      /** The light the scene is actually drawn with (browser tests of the day/night cycle). */
      light: () => ({
        background: `#${(scene.background as THREE.Color).getHexString()}`,
        sun: sun.intensity,
        hemi: hemi.intensity,
        night: nightStrength.value,
        minute: propsRef.current.clock.minute,
        preset: propsRef.current.clock.fixedPreset,
      }),
      /** The district name sprites: how many stand in the scene, and whether they are shown. */
      supplyPins: () => pinLayer.pins,
      signs: () => propsRef.current.signs,
      sitePins: () => siteLayer.pins,
      districtLabels: () => ({ count: labelGroup.children.length, visible: labelGroup.visible }),
      ground: (x: number, z: number) => groundAtScene(x, z),
      /** Centre on a cell; `lift` > 0 shows it higher up the screen (clear of panels). */
      center: (cx: number, cz: number, zoom?: number, lift = 0) => {
        const distance = zoom ?? rig.zoom;
        rig.targetX = cx * m - half - Math.sin(rig.yaw) * distance * lift * -1;
        rig.targetZ = cz * m - half - Math.cos(rig.yaw) * distance * lift * -1;
        if (zoom) rig.zoom = zoom;
        rig.targetY = groundAtScene(rig.targetX, rig.targetZ);
        applyRig();
      },
    };
    (window as unknown as { __terra?: unknown }).__terra = debug;

    hooksRef.current = {
      setExplore,
      rebuildScenery,
      setLight,
      setElevation: (on) => {
        elevationUniform.value = on ? 1 : 0;
        needsDraw = true;
      },
      goHome,
      showMoves,
      goTo,
      refreshPreview,
      hidePreview: () => {
        hidePreview();
        propsRef.current.onPreview(null, pointer.x, pointer.y);
      },
    };
    rebuildScenery();
    setLight(propsRef.current.clock);
    if (propsRef.current.pickCellRef) {
      propsRef.current.pickCellRef.current = () =>
        pointer.inside && !overUi(pointer.x, pointer.y) ? tileAt(pointer.x, pointer.y) : null;
    }
    if (propsRef.current.explore) setExplore(propsRef.current.explore);
    if (propsRef.current.floatRef) propsRef.current.floatRef.current = (text, good, x, z) => fun?.float(text, good, x, z);
    if (propsRef.current.captureRef) {
      propsRef.current.captureRef.current = () => {
        renderer.render(scene, camera);
        return renderer.domElement;
      };
    }

    // ---- Frame loop -------------------------------------------------------
    let frame = 0;
    let previous = performance.now();
    let treesDirty = true;
    let treesTaken = '';
    let lastDraw = 0;
    let reachShown = propsRef.current.reachFlash ?? null;
    /** Smoke, turning parts, dust and the wind in the trees; all still with reduced motion. */
    const stepMotion = (dt: number, now: number) => {
      const moving = shadows && !propsRef.current.reducedMotion;
      const wind = weatherEffectsOf(weatherOf(world)).wind;
      swayAmount.value = moving ? motionRules.sway.calm * wind : 0;
      swayTime.value = ((now - sceneStart) / 1000) * motionRules.sway.speed;
      cityMotion.setVisible(moving);
      const people = crowd.update(world, {
        dt, x: (rig.targetX + half) / world.cellMeters, z: (rig.targetZ + half) / world.cellMeters, zoom: rig.zoom, daylight,
        on: moving && !explore,
        place: (x, z, out) => {
          const sx = x * world.cellMeters - half;
          const sz = z * world.cellMeters - half;
          out.set(sx, groundAtScene(sx, sz) + 0.12, sz);
        },
      });
      if (people) needsDraw = true;
      const wanted = propsRef.current.fun;
      if (!fun && wanted) fun = wanted.create(world, wanted.host, scene, mount, shadows);
      const box = renderer.domElement;
      if (fun?.update({
        dt, time: (now - sceneStart) / 1000, x: (rig.targetX + half) / world.cellMeters, z: (rig.targetZ + half) / world.cellMeters, zoom: rig.zoom,
        minute: propsRef.current.clock.minute, day: propsRef.current.clock.day, running: propsRef.current.clock.speed > 0, low: !shadows, motion: !propsRef.current.reducedMotion, on: !explore, photo: propsRef.current.photo === true, camera, width: box.clientWidth, height: box.clientHeight,
        place: (x, z, out) => {
          const sx = x * world.cellMeters - half;
          const sz = z * world.cellMeters - half;
          out.set(sx, groundAtScene(sx, sz) + 0.12, sz);
        },
      })) needsDraw = true;
      const flash = propsRef.current.reachFlash ?? null;
      if (flash !== reachShown) {
        reachShown = flash;
        const corner = (x: number, z: number) => {
          const sx = x * world.cellMeters - half;
          const sz = z * world.cellMeters - half;
          return [sx, groundAtScene(sx, sz) + 0.45, sz] as const;
        };
        reachRing.show(flash?.cells ?? [], corner, now / 1000);
      }
      if (reachRing.update(now / 1000, !moving)) needsDraw = true;
      if (!moving) return;
      const pixels = renderer.domElement.height / (2 * Math.tan((camera.fov * Math.PI) / 360));
      if (cityMotion.update({ time: (now - sceneStart) / 1000, dt, wind, light: daylight, pixels })) needsDraw = true;
    };
    const animate = () => {
      const now = performance.now();
      const before = previous;
      const dt = Math.min(0.1, (now - previous) / 1000);
      previous = now;
      waterTime.value = (now / 1000) % 1000;
      riseClock.value = now / 1000;
      if ([buildingRise, serviceRise, utilityRise, landmarkRise].some(riseActive)) needsDraw = true;

      if (dragging === 'stroke' && strokeTile) {
        propsRef.current.onStrokeTick(strokeTile, dt, { ...mods });
        refreshPreview();
      }

      // An update that already comes late gets no more work, but never more than five in a row.
      const late = !firstDraw && world.population >= balance.performance.spreadNightFrom && now - before > 40 && lateFrames < 5;
      lateFrames = late ? lateFrames + 1 : 0;
      if (late) restFrames = Math.max(restFrames, 2);
      // The update that ends the night has its own work to do, so the picture follows one later.
      if (propsRef.current.nightBusy) restFrames = 2;
      else if (restFrames > 0) restFrames -= 1;
      syncRoads();
      syncZones();
      syncDistricts();
      syncLots();
      syncBuildings();
      syncServices();
      syncSurfaces();
      syncDecor();
      syncLandmarks();
      syncLabels();
      // The labels are a switch in the Layers panel and only appear from the medium zoom out.
      labelGroup.visible = propsRef.current.showDistrictLabels === true && labelsVisibleAt(rig.zoom);
      syncFires();
      if (world.fires.length > 0) {
        // A slow breath on the flames, so a fire reads as living without costing a frame more.
        fireMaterial.opacity = 0.78 + 0.14 * Math.sin(now / 120);
        fireTime.value = (now / 1000) % 1000;
        needsDraw = true;
      }
      syncUtilities();
      syncPins(now);
      syncTransit();
      syncLayer();
      firstDraw = false;
      stepExplore(dt, now);
      if (!late) updateVehicles(dt);
      syncWeather();
      updatePrecipitation(dt, (now / 1000) % 1000);
      stepMotion(dt, now);
      if (world.dirtyChunks.size > 0) {
        let border = false;
        for (const index of world.dirtyChunks) {
          rebuildChunk(index);
          const cx = index % world.chunksPerSide;
          const cz = Math.floor(index / world.chunksPerSide);
          if (cx === 0 || cz === 0 || cx === world.chunksPerSide - 1 || cz === world.chunksPerSide - 1) border = true;
        }
        world.dirtyChunks.clear();
        if (border) {
          skirt.geometry.dispose();
          skirt.geometry = toGeometry(buildSkirtMesh(world));
        }
        treesDirty = true;
        previewKey = '';
        needsDraw = true;
      }
      // Whatever takes a cell takes its tree: a new building must not have a pine through its roof.
      const taken = `${world.buildingRevision}:${world.serviceRevision}:${world.utilityRevision}:${world.landmarkRevision}`;
      if (taken !== treesTaken) {
        treesTaken = taken;
        treesDirty = true;
      }
      if (treesDirty) {
        updateTrees();
        treesDirty = false;
      }

      const axes = cameraAxes();
      const forward = (keys.has(axes.forward) ? 1 : 0) - (keys.has(axes.back) ? 1 : 0);
      const strafe = (keys.has(axes.right) ? 1 : 0) - (keys.has(axes.left) ? 1 : 0);
      const rotate = (keys.has(axes.rotateLeft) ? 1 : 0) - (keys.has(axes.rotateRight) ? 1 : 0);
      const noTool = !propsRef.current.armedTool;
      const tilt = noTool ? (keys.has(axes.tiltUp) ? 1 : 0) - (keys.has(axes.tiltDown) ? 1 : 0) : 0;
      if (explore) zoomGoal = null;
      stepZoom(1 - Math.exp(-dt * motionRules.camera.zoomEase));
      let moved = false;
      if (!explore && stepDemo(dt)) moved = true;
      if (explore) {
        // Walk and drive own the keys and the camera: the city camera and its flights wait.
      } else if (flight) {
        if (propsRef.current.reducedMotion) {
          rig.targetX = flight.x;
          rig.targetZ = flight.z;
          rig.zoom = flight.zoom;
          flight = null;
        } else {
          const ease = Math.min(1, dt * 4);
          rig.targetX += (flight.x - rig.targetX) * ease;
          rig.targetZ += (flight.z - rig.targetZ) * ease;
          rig.zoom += (flight.zoom - rig.zoom) * ease;
          if (Math.hypot(flight.x - rig.targetX, flight.z - rig.targetZ) < 0.5 && Math.abs(flight.zoom - rig.zoom) < 1) flight = null;
        }
        moved = true;
      }
      if (explore) {
        // nothing: handled by stepExplore
      } else if (forward || strafe || rotate || tilt) {
        flight = null;
        const speed = rig.zoom * 0.9 * dt * (propsRef.current.cameraScale ?? 1);
        rig.targetX += (-Math.sin(rig.yaw) * forward + Math.cos(rig.yaw) * strafe) * speed;
        rig.targetZ += (-Math.cos(rig.yaw) * forward - Math.sin(rig.yaw) * strafe) * speed;
        rig.yaw += rotate * 1.1 * dt;
        rig.tilt = clampTilt(rig.tilt + tilt * 30 * dt);
        moved = true;
        looked();
      } else if (!propsRef.current.reducedMotion && dragging === 'none' && Math.hypot(velocity.x, velocity.z) > rig.zoom * 0.004) {
        // Gentle inertia after a pan.
        rig.targetX += velocity.x * dt;
        rig.targetZ += velocity.z * dt;
        // The same fade whatever the frame rate is.
        const fade = Math.exp(-dt * CAMERA_LIMITS.glideFade);
        velocity = { x: velocity.x * fade, z: velocity.z * fade };
        moved = true;
      }
      if (moved || Math.abs(groundAtScene(rig.targetX, rig.targetZ) - rig.targetY) > 0.05) applyRig();
      if (cityModels.update(camera, riseActive(buildingRise) ? growing : null)) needsDraw = true;
      const { signs } = propsRef.current;
      if (signs) {
        const width = mount.clientWidth;
        const height = mount.clientHeight;
        camera.updateMatrixWorld();
        const mark = `${width}:${height}:${camera.position.x}:${camera.position.y}:${camera.position.z}:${camera.quaternion.x}:${camera.quaternion.y}:${camera.quaternion.z}`;
        signs.frame({ camera, width, height, yaw: rig.yaw, x: (rig.targetX + half) / m, z: (rig.targetZ + half) / m, mark });
      }
      // Low quality redraws only when something changed (plus a slow tick for
      // the water), so weak devices stay responsive.
      if (shadows || (needsDraw && now - lastDraw >= 32) || now - lastDraw >= 250) {
        renderer.render(scene, camera);
        lastDraw = now;
        needsDraw = false;
      }
      // Ambience follows the camera distance, reported a few times a second, not per frame.
      if (now - lastZoomReport >= 250 && Math.abs(rig.zoom - lastZoom) > 1) {
        lastZoomReport = now;
        lastZoom = rig.zoom;
        propsRef.current.onZoom?.(rig.zoom);
      }
      frame = requestAnimationFrame(animate);
    };
    animate();

    return () => {
      cancelAnimationFrame(frame);
      if (explore) finishExplore();
      if (propsRef.current.pickCellRef) propsRef.current.pickCellRef.current = null;
      observer.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', endPointer);
      canvas.removeEventListener('pointercancel', endPointer);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('click', onClick);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('dblclick', onDoubleClick);
      canvas.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      for (const mesh of [...chunkMeshes.values(), ...waterMeshes.values()]) mesh.geometry.dispose();
      skirt.geometry.dispose();
      for (const child of sceneryGroup.children) if (child instanceof THREE.Mesh) child.geometry.dispose();
      sceneryMaterials.forEach((mat) => mat.dispose());
      areaMeshes.forEach(({ mesh, material }) => {
        mesh.geometry.dispose();
        material.dispose();
      });
      [trunkGeo, coneGeo, roundGeo, previewBase.geometry].forEach((geo) => geo.dispose());
      [groundMaterial, waterMaterial, skirtMaterial, trunkMat, crownMat, rounds.material as THREE.Material, previewBaseMat, previewHatchMat].forEach(
        (mat) => mat.dispose(),
      );
      trunks.dispose();
      cones.dispose();
      rounds.dispose();
      vehicleAllMeshes.forEach((mesh) => mesh.dispose());
      signals.dispose();
      vehicleGeos.forEach((geo) => geo.dispose());
      [vehicleBodyMat, vehicleGlassMat, vehicleDetailMat, vehicleLightMat].forEach((mat) => mat.dispose());
      hatch.dispose();
      badBase.geometry.dispose();
      gridGeometry.dispose();
      zoneOverlay.geometry.dispose();
      zoneMaterial.dispose();
      districtOverlay.geometry.dispose();
      districtMaterial.dispose();
      lotMarkers.geometry.dispose();
      lotMaterial.dispose();
      fireMesh.geometry.dispose();
      fireMaterial.dispose();
      buildingMesh.geometry.dispose();
      buildingMaterial.dispose();
      precip.geometry.dispose();
      precipMaterial.dispose();
      rainTexture.dispose();
      snowTexture.dispose();
      gridMat.dispose();
      badBaseMat.dispose();
      cityMotion.dispose();
      cityModels.dispose();
      crowd.dispose();
      window.removeEventListener('pointerup', noteTouch, true);
      window.removeEventListener('keydown', noteTouch, true);
      fun?.dispose();
      reachRing.dispose();
      pinLayer.dispose();
      siteLayer.dispose();
      transitLayer.dispose();
      for (const mesh of [roadMesh, serviceMesh, utilityMesh, layerMesh, paintedMesh, decorMesh, landmarkMesh, roadNight, decorNight, buildingNight]) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      }
      renderer.dispose();
      if (canvas.parentElement === mount) mount.removeChild(canvas);
      const holder = window as unknown as { __terra?: unknown };
      if (holder.__terra === debug) delete holder.__terra;
    };
    // The scene is created once per world; live props are read through propsRef.
     
  }, [props.world]);

  useEffect(() => {
    hooksRef.current.setExplore(props.explore ?? null);
  }, [props.explore]);

  useEffect(() => {
    hooksRef.current.rebuildScenery();
  }, [props.revision]);

  useEffect(() => {
    hooksRef.current.setLight(props.clock);
  }, [props.clock]);

  useEffect(() => {
    hooksRef.current.setElevation(props.elevation);
  }, [props.elevation]);

  useEffect(() => {
    if (props.homeSignal > 0) hooksRef.current.goHome();
  }, [props.homeSignal]);

  useEffect(() => {
    if ((props.demoSignal ?? 0) > 0) hooksRef.current.showMoves();
  }, [props.demoSignal]);

  const focusX = props.focus?.x;
  const focusZ = props.focus?.z;
  const focusZoom = props.focus?.zoom;
  const focusShift = useRef({ lift: 0, side: 0 });
  focusShift.current = { lift: props.focus?.lift ?? 0, side: props.focus?.side ?? 0 };
  const focusTick = props.focus?.signal ?? 0;
  useEffect(() => {
    if (focusTick <= 0 || focusX === undefined || focusZ === undefined || focusZoom === undefined) return;
    hooksRef.current.goTo(focusX, focusZ, focusZoom, focusShift.current.lift, focusShift.current.side);
  }, [focusTick, focusX, focusZ, focusZoom]);

  useEffect(() => {
    if (props.previewSignal) hooksRef.current.refreshPreview();
  }, [props.previewSignal]);

  useEffect(() => {
    if (!props.armedTool) hooksRef.current.hidePreview();
  }, [props.armedTool]);

  return (
    <div
      className="city-canvas"
      ref={mountRef}
      data-testid="city-canvas"
      data-color-mode={props.colorMode ?? 'normal'}
    />
  );
}
