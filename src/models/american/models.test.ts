import * as THREE from 'three';
import manifest from '../../data/americanModels.json';
import { checkModel, lodCheck } from '../../tools/modelFit';
import { buildLods, groundSize, hasNightGlow, setNight, triangleCount } from '../kit';
import { americanModels } from './index';

function sizeOf(object: THREE.Object3D): THREE.Vector3 {
  return new THREE.Box3().setFromObject(object, true).getSize(new THREE.Vector3());
}

function names(object: THREE.Object3D): Set<string> {
  const out = new Set<string>();
  object.traverse((child) => out.add(child.name));
  return out;
}

function colours(object: THREE.Object3D): string[] {
  const out: string[] = [];
  object.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh) return;
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of list) out.push((m as THREE.MeshStandardMaterial).color.getHexString());
  });
  return out;
}

// jsdom has no canvas; textures fall back to plain colours there. Models are
// built while tests are collected, so the mock must be in place first.
vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);

describe('code-built American Hometown models', () => {
  it('has a builder for every listed model, and the list has no duplicates', () => {
    const ids = manifest.models.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(americanModels[id]?.build, id).toBeTypeOf('function');
  });

  it('lists as many colour versions as each builder makes', () => {
    for (const entry of manifest.models) {
      expect(entry.variants.length, entry.id).toBe(americanModels[entry.id].variants);
    }
  });

  for (const entry of manifest.models) {
    describe(entry.name, () => {
      const def = americanModels[entry.id];
      const model = def.build(0);

      it('stays inside its triangle budget and is detailed, not a box', () => {
        const triangles = triangleCount(model);
        expect(triangles).toBeGreaterThan(1000);
        expect(triangles).toBeLessThanOrEqual(entry.triangleBudget);
      });

      it('fits inside its lot, uses most of it, and sits on the ground', () => {
        const overhang = (entry as { overhang?: string[] }).overhang ?? [];
        const size = overhang.length ? groundSize(model, overhang) : sizeOf(model);
        const result = checkModel(
          { triangles: 1, size: { x: size.x, y: size.y, z: size.z }, textured: true, emissive: true, meshes: 1 },
          entry.footprint,
          manifest.cellMeters,
          entry.triangleBudget,
        );
        expect(result.find((item) => item.id === 'footprint')?.pass, JSON.stringify(size)).toBe(true);
        expect(new THREE.Box3().setFromObject(model, true).min.y).toBeGreaterThanOrEqual(-0.01);
      });

      it('has night lights that switch on and off', () => {
        expect(hasNightGlow(model)).toBe(true);
        const glow: THREE.MeshStandardMaterial[] = [];
        model.traverse((child: THREE.Object3D) => {
          const mesh = child as THREE.Mesh;
          if (!mesh.isMesh) return;
          const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of list) {
            const material = m as THREE.MeshStandardMaterial;
            if (material.userData?.nightGlow) glow.push(material);
          }
        });
        setNight(model, true);
        expect(glow.every((m) => m.emissiveIntensity > 0)).toBe(true);
        setNight(model, false);
        expect(glow.every((m) => m.emissiveIntensity === 0)).toBe(true);
      });

      it('has 3 detail levels, each lighter than the last', () => {
        const lod = buildLods(def.build(0), manifest.lodDistances);
        const levels = lod.levels.map((level) => triangleCount(level.object));
        expect(lodCheck(levels).pass, levels.join(' → ')).toBe(true);
        expect(lod.levels.map((level) => level.distance)).toEqual(manifest.lodDistances);
      });

      it('builds every colour version, and versions look different', () => {
        const versions = Array.from({ length: def.variants }, (_, v) => def.build(v));
        for (const version of versions) expect(triangleCount(version)).toBeGreaterThan(1000);
        if (versions.length > 1) expect(colours(versions[0]).join()).not.toBe(colours(versions[1]).join());
        if (['housing', 'shops'].includes(entry.category)) expect(def.variants).toBeGreaterThanOrEqual(2);
      });
    });
  }

  const required: Record<string, string[]> = {
    'us-clapboard-home': ['window', 'sill', 'shutter', 'door', 'porch-post', 'baluster', 'dormer', 'chimney', 'gutter', 'picket', 'mailbox'],
    'us-corner-diner': ['red-stripe', 'window-band', 'mullion', 'booth', 'canopy', 'ac-unit', 'sign-panel', 'neon', 'bench'],
    'us-water-tank': ['leg', 'brace', 'tank-body', 'tank-band', 'catwalk', 'ladder-rung', 'fence', 'beacon'],
    'us-ranch-bungalow': ['brick-front', 'window', 'door', 'chimney', 'carport-roof', 'car', 'driveway', 'mailbox', 'hedge'],
    'us-twin-house': ['roof:gambrel', 'dormer-body', 'door-hood', 'bracket', 'chimney', 'mailbox', 'bin'],
    'us-stacked-flats': ['bay', 'cornice', 'bracket', 'step', 'landing', 'stair', 'parapet', 'picket', 'shed'],
    'us-downtown-tower': ['podium', 'tower', 'crown', 'canopy', 'quoin', 'water-tank', 'car', 'lamp-head', 'beacon'],
    'us-dry-goods': ['shopfront', 'awning', 'sign-panel', 'cornice', 'bracket', 'lintel', 'stair', 'bench', 'bike-rack'],
    'us-filling-station': ['canopy-band', 'canopy-light', 'pump', 'pump-screen', 'hose', 'bollard', 'pylon', 'car', 'air-pump'],
    'us-fresh-market': ['entrance', 'shopfront', 'awning', 'loading-door', 'stripe', 'car', 'cart', 'ac-unit', 'island'],
    'us-roadside-plaza': ['shopfront', 'false-front', 'sign-panel', 'walkway-roof', 'post', 'stripe', 'car', 'pylon'],
    'us-main-street-office': ['entrance', 'lintel', 'cornice', 'bracket', 'pediment', 'quoin', 'flag', 'car', 'step'],
    'us-savings-bank': ['column', 'column-cap', 'pediment', 'clock', 'clock-hand', 'step', 'deposit-box', 'lamp-head'],
    'us-brick-midrise': ['facade', 'shopfront', 'canopy', 'quoin', 'cornice', 'landing', 'penthouse', 'dumpster'],
    'us-office-park': ['glass', 'panel-band', 'mullion', 'entrance', 'canopy', 'monument-sign', 'car', 'stripe'],
    'us-skyline-tower': ['lobby', 'tower', 'setback', 'crown', 'spire', 'beacon', 'fountain', 'planter'],
    'us-machine-shop': ['roof:gambrel', 'sliding-door', 'hayloft-door', 'weathervane', 'lean-to-roof', 'steel-stock', 'drum', 'car'],
    'us-farm-silos': ['silo', 'silo-dome', 'silo-ring', 'ladder-rung', 'elevator-leg', 'chute', 'shed-roof', 'truck'],
    'us-freight-warehouse': ['roll-up-door', 'dock-seal', 'bumper', 'dock-canopy', 'truck', 'step', 'stripe'],
    'us-cannery': ['facade', 'sawtooth', 'chimney', 'smoke', 'water-tank', 'loading-platform', 'crate', 'truck'],
    'us-steel-mill': ['mill-shed', 'roof-light', 'furnace', 'stack', 'smoke', 'conveyor', 'ore-pile', 'gas-tank', 'rail', 'ore-car'],
    'us-town-hall': ['column', 'pediment', 'cupola', 'clock', 'bell', 'weathervane', 'flag', 'bench'],
    'us-engine-house': ['engine-door', 'open-bay', 'fire-engine', 'ladder-rung', 'light-bar', 'hose-tower', 'siren', 'hydrant'],
    'us-sheriff-office': ['entrance', 'canopy', 'patrol-car', 'light-bar', 'fence', 'antenna', 'beacon', 'flag'],
    'us-family-clinic': ['cross-sign', 'canopy', 'shopfront', 'ambulance', 'ambulance-bay', 'roll-up-door', 'crosswalk'],
    'us-elementary-school': ['facade', 'entrance', 'pediment', 'bell', 'school-bus', 'swing-seat', 'slide', 'backboard'],
    'us-gas-power-plant': ['turbine-hall', 'hrsg', 'stack', 'smoke', 'fan', 'transformer', 'insulator', 'pylon-leg', 'pipe'],
    'us-wind-turbine': ['tower', 'nacelle', 'rotor', 'blade', 'rotor-hub', 'beacon', 'transformer', 'fence'],
    'us-sewage-plant': ['settling-tank', 'bridge', 'aeration-basin', 'foam', 'digester', 'pump-house', 'outfall-pipe', 'outfall-headwall'],
    'us-county-landfill': ['mound', 'tipping-face', 'rubbish', 'compactor', 'methane-vent', 'scale-plate', 'weigh-shed', 'barrier-arm', 'truck'],
    'us-founders-monument': ['plinth', 'column', 'flute', 'bronze-panel', 'torch', 'torch-flame', 'bench', 'uplight'],
    'us-clock-dome-courthouse': ['facade', 'column', 'pediment', 'drum', 'clock', 'dome', 'dome-rib', 'lantern', 'flag'],
    'us-rail-depot': ['roof', 'bracket', 'clock', 'ticket-bay', 'platform-canopy', 'locomotive', 'coach', 'rail', 'freight-shed'],
    'us-marquee-theater': ['auditorium', 'blade-sign', 'bulb', 'marquee', 'marquee-board', 'ticket-booth', 'poster', 'rope'],
    'us-hometown-stadium': ['outfield', 'infield', 'base', 'mound', 'outfield-wall', 'scoreboard', 'grandstand', 'grandstand-roof', 'light-tower', 'entrance-gate'],
    'us-pocket-park': ['path', 'bench', 'drinking-fountain', 'flower-bed', 'picket', 'lamp-head', 'trunk'],
    'us-playground': ['swing-seat', 'slide', 'climbing-frame', 'sand', 'see-saw', 'spring-rider', 'picket', 'bench'],
    'us-town-green': ['bandstand-base', 'bandstand-roof', 'baluster', 'cupola', 'bench', 'flower-bed', 'hedge', 'lamp-head'],
    'us-picnic-grove': ['picnic-table', 'shelter-slab', 'roof', 'grill', 'car-park', 'car', 'bin', 'trunk'],
    'us-reed-library': ['column', 'pediment', 'cupola', 'lintel', 'keystone', 'book-return', 'bench', 'step'],
  'us-quad-hall': ['tower', 'spire', 'clock', 'column', 'pediment', 'wing', 'fountain-basin', 'path', 'bench'],
  'us-county-hospital': ['facade', 'atrium-glass', 'canopy', 'helipad', 'helipad-mark', 'ambulance-bay', 'ambulance', 'plant-room'],
  'us-precinct-headquarters': ['facade', 'entrance-glass', 'canopy', 'garage-wing', 'roll-up-door', 'patrol-car', 'fence', 'beacon'],
  'us-fire-command': ['engine-door', 'open-bay', 'fire-engine', 'hose-tower', 'tower-platform', 'ladder-rung', 'wall-lamp', 'hydrant'],
  'us-rest-hill-cemetery': ['fence-post', 'gate-pier', 'gate-arch', 'headstone', 'headstone-top', 'cupola', 'cypress', 'path', 'bench'],
  'us-quiet-grove-crematorium': ['column', 'porch-roof', 'stack', 'stack-cap', 'pool-water', 'bench', 'car', 'path'],
  'us-painted-pony-carousel': ['deck', 'post', 'roof', 'finial', 'pony', 'pony-body', 'booth', 'pole', 'bench'],
  'us-willow-bend-farm': ['roof:gambrel', 'sliding-door', 'hayloft-door', 'weathervane', 'fence-post', 'animal', 'hay-bale', 'trough', 'pond-water', 'scarecrow-post'],
  'us-harvest-market': ['stall-post', 'canopy', 'counter', 'crate', 'produce', 'pumpkin', 'light-pole', 'bulb', 'bench'],
  'us-sunfield-solar-farm': ['panel', 'panel-frame', 'post', 'rail', 'control-building', 'inverter', 'transformer', 'insulator', 'fence'],
  'us-iron-ridge-coal-plant': ['boiler-house', 'turbine-hall', 'stack', 'stack-band', 'smoke', 'coal-pile', 'conveyor', 'wagon', 'transformer', 'pylon-leg'],
  'us-stillwater-dam': ['dam-body', 'crest', 'spillway-pier', 'spillway-gate', 'spill-water', 'powerhouse', 'penstock', 'transformer', 'rail'],
  'us-gridline-substation': ['transformer', 'cooling-fin', 'insulator', 'gantry-leg', 'gantry-beam', 'control-hut', 'cable-tray', 'fence', 'beacon'],
  'us-springhead-well': ['walls', 'vent-stack', 'basin', 'basin-water', 'spout', 'pressure-tank', 'pipe', 'valve-wheel', 'picket'],
  'us-riverbank-intake': ['intake-block', 'screen-bar', 'pump-house', 'pipe', 'valve-wheel', 'jetty', 'crane-beam', 'river', 'bollard'],
  'us-clearwell-waterworks': ['filter-basin', 'basin-water', 'clarifier', 'clearwell-tank', 'tank-band', 'chemical-drum', 'pipe', 'pump-kiosk', 'ladder-rung'],
  'us-headwall-outfall': ['headwall', 'outfall-pipe', 'flap-gate', 'screening-chamber', 'grating', 'manhole', 'riprap', 'control-kiosk'],
  'us-neighbourhood-treatment': ['clarifier', 'sweep-arm', 'aeration-basin', 'foam', 'operations-building', 'blower-shed', 'pipe', 'fence'],
  'us-lagoon-ponds': ['lagoon-berm', 'lagoon-water', 'aerator', 'aerator-motor', 'outlet-weir', 'pipe', 'pump-kiosk', 'reeds', 'fence'],
  'us-builders-yard': ['shed-post', 'planks', 'office', 'heap', 'crane-mast', 'crane-jib', 'truck', 'fence'],
  'us-second-life-recycling': ['sorting-hall', 'sawtooth', 'roll-up-door', 'bale', 'skip', 'bottle-bank', 'baler', 'weighbridge', 'truck'],
  'us-cinder-hill-incinerator': ['tipping-hall', 'bay-door', 'boiler-house', 'flue-vessel', 'stack', 'stack-band', 'smoke', 'turbine-shed', 'transformer', 'truck'],
  'us-ironstone-mine': ['headframe-leg', 'winding-wheel', 'rope', 'engine-house', 'ore-hopper', 'conveyor', 'ore-stockpile', 'adit-opening', 'rail', 'mine-cart'],
  'us-prairie-oil-well': ['pumpjack', 'walking-beam', 'horse-head', 'counterweight', 'storage-tank', 'catwalk', 'flowline', 'pump-house', 'car-body'],
  'us-timberline-plot': ['conifer', 'seedling', 'logging-track', 'log', 'log-truck', 'cabin', 'tower-leg', 'lookout-cab', 'beacon'],
  'us-plowland-farm': ['field', 'crop-row', 'wheat-row', 'furrow', 'barn', 'silo', 'windmill-leg', 'windmill-wheel', 'tractor', 'hay-roll'],
  'us-cedar-creek-sawmill': ['mill-wall', 'saw-bench', 'saw-blade', 'debarker', 'cyclone', 'log', 'lumber-stack', 'sticker', 'loader', 'truck'],
  'us-harbor-point-refinery': ['column', 'column-band', 'platform', 'pipe', 'sphere-tank', 'tank', 'floating-roof', 'flare-stack', 'flare-flame', 'loading-rack'],
  'us-anvil-steel-works': ['furnace-shed', 'charging-door', 'baghouse-module', 'stack', 'cooling-tower', 'rolling-mill', 'gantry-leg', 'crane-bridge', 'scrap-pile', 'billet'],
  'us-ball-field': ['outfield', 'infield', 'base', 'mound', 'fence', 'foul-pole', 'bleachers', 'bleacher-seat', 'light-tower'],
  };

  it('covers every category of the MVP list with at least five buildings each', () => {
    const counts: Record<string, number> = {};
    for (const entry of manifest.models) counts[entry.category] = (counts[entry.category] ?? 0) + 1;
    for (const category of ['housing', 'shops', 'offices', 'industry', 'services', 'utilities', 'landmarks', 'parks']) {
      expect(counts[category], category).toBeGreaterThanOrEqual(5);
    }
  });

  it('keeps every landmark sign free of letters (signs are plain panels and shapes)', () => {
    for (const id of ['us-marquee-theater', 'us-hometown-stadium', 'us-rail-depot']) {
      const found = names(americanModels[id].build(0));
      expect([...found].some((name) => /text|letter|word/.test(name)), id).toBe(false);
    }
  });

  it('lets only the turbine blades overhang the lot, and the rotor is one group the game can spin', () => {
    const turbine = americanModels['us-wind-turbine'].build(0);
    const all = sizeOf(turbine);
    const ground = groundSize(turbine, ['blade', 'rotor-hub']);
    expect(all.x).toBeGreaterThan(8);
    expect(ground.x).toBeLessThanOrEqual(8);
    expect(ground.z).toBeLessThanOrEqual(8);
    const rotor = turbine.getObjectByName('rotor');
    expect(rotor?.children.filter((child) => child.name === 'blade')).toHaveLength(3);
  });

  it('never uses a red cross on the clinic (protected emblem)', () => {
    for (let v = 0; v < americanModels['us-family-clinic'].variants; v += 1) {
      const clinic = americanModels['us-family-clinic'].build(v);
      clinic.traverse((child) => {
        if (child.name !== 'cross-sign') return;
        const colour = ((child as THREE.Mesh).material as THREE.MeshStandardMaterial).color;
        const isRed = colour.r > 0.6 && colour.g < 0.35 && colour.b < 0.35;
        expect(isRed).toBe(false);
      });
    }
  });
  for (const [id, parts] of Object.entries(required)) {
    it(`gives ${id} its quality-bar details`, () => {
      const found = names(americanModels[id].build(0));
      for (const part of parts) expect(found.has(part), part).toBe(true);
    });
  }

  it('drops small parts in the middle and far detail levels', () => {
    const lod = buildLods(americanModels['us-clapboard-home'].build(0), manifest.lodDistances);
    const [close, mid, far] = lod.levels.map((level) => names(level.object));
    expect(close.has('baluster')).toBe(true);
    expect(mid.has('baluster')).toBe(false);
    expect(mid.has('frame')).toBe(true);
    expect(far.has('frame')).toBe(false);
    expect(far.has('walls')).toBe(true);
    expect(far.has('roof')).toBe(true);
  });
});
