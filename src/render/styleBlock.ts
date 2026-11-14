import * as THREE from 'three';
import {
  buildingDefFor,
  furnitureFor,
  landmarkFor,
  neutralStyle,
  type BlockBuilding,
  type BlockLayout,
  type BuildingDef,
  type FurnitureDef,
  type LandmarkDef,
  type StyleDef,
} from '../styleTest/styles';

export interface BuiltBlock {
  group: THREE.Group;
  missing: string[];
}

function material(hex: string, options: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: 0.86, metalness: 0.02, ...options });
}

function boxMesh(
  width: number,
  height: number,
  depth: number,
  color: string,
  name = 'part',
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material(color));
  mesh.name = name;
  return mesh;
}

function tileCenter(x: number, z: number, width: number, depth: number, block: BlockLayout): THREE.Vector3 {
  const tile = block.metrics.tile;
  const half = (block.size * tile) / 2;
  return new THREE.Vector3(
    x * tile + (width * tile) / 2 - half,
    0,
    z * tile + (depth * tile) / 2 - half,
  );
}

function roofHeight(shape: string, width: number, pitch: number): number {
  if (shape === 'flat' || shape === 'battlement') return 0.08;
  return Math.max(0.22, pitch * width * 0.34);
}

function buildRoof(shape: string, width: number, depth: number, height: number, color: string): THREE.Group {
  const group = new THREE.Group();
  group.name = `roof:${shape}`;

  if (shape === 'hip') {
    const radius = Math.hypot(width, depth) / 2;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 4), material(color));
    cone.rotation.y = Math.PI / 4;
    cone.position.y = height / 2;
    cone.name = 'roof:hip';
    group.add(cone);
    return group;
  }

  if (shape === 'flat' || shape === 'battlement') {
    const slab = boxMesh(width, 0.1, depth, color, 'roof:flat');
    slab.position.y = 0.05;
    group.add(slab);
    if (shape === 'battlement') {
      const step = 0.16;
      for (let x = -width / 2 + step / 2; x < width / 2; x += step * 2) {
        const front = boxMesh(step, 0.14, 0.08, color, 'roof:crenel');
        front.position.set(x, 0.17, depth / 2 - 0.04);
        group.add(front);
        const back = boxMesh(step, 0.14, 0.08, color, 'roof:crenel');
        back.position.set(x, 0.17, -depth / 2 + 0.04);
        group.add(back);
      }
      for (let z = -depth / 2 + step / 2; z < depth / 2; z += step * 2) {
        const side = boxMesh(0.08, 0.14, step, color, 'roof:crenel');
        side.position.set(width / 2 - 0.04, 0.17, z);
        group.add(side);
      }
    }
    return group;
  }

  if (shape === 'dome') {
    const radius = Math.min(width, depth) / 2;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
      material(color),
    );
    dome.name = 'roof:dome';
    group.add(dome);
    return group;
  }

  const shape2d = new THREE.Shape();
  const halfWidth = width / 2;
  if (shape === 'gambrel') {
    // Barn roof: steep lower slopes, shallow upper slopes.
    shape2d.moveTo(-halfWidth, 0);
    shape2d.lineTo(halfWidth, 0);
    shape2d.lineTo(halfWidth * 0.6, height * 0.65);
    shape2d.lineTo(0, height);
    shape2d.lineTo(-halfWidth * 0.6, height * 0.65);
  } else if (shape === 'shed') {
    shape2d.moveTo(-halfWidth, 0);
    shape2d.lineTo(halfWidth, 0);
    shape2d.lineTo(halfWidth, height);
  } else {
    shape2d.moveTo(-halfWidth, 0);
    shape2d.lineTo(halfWidth, 0);
    shape2d.lineTo(0, height);
  }
  shape2d.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape2d, { depth, bevelEnabled: false });
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.z = -depth / 2;
  mesh.name = `roof:${shape}`;
  group.add(mesh);
  return group;
}

function defaultBuildingDef(building: BlockBuilding): BuildingDef {
  return {
    id: building.id,
    category: building.category,
    nameKey: neutralStyle.nameKey,
    wallColor: neutralStyle.facadeKit.wallColor,
    roofColor: neutralStyle.roofKit.color,
    roofShape: neutralStyle.roofKit.shape,
    floors: building.floors ?? 1,
    extras: [],
  };
}

function addWindows(
  group: THREE.Group,
  width: number,
  depth: number,
  floors: number,
  floorHeight: number,
  baseY: number,
  windowColor: string,
  trimColor: string,
  shutters: boolean,
): void {
  const columns = Math.min(3, Math.max(1, Math.round(width / 0.42)));
  for (let row = 0; row < floors; row += 1) {
    const y = baseY + row * floorHeight + floorHeight * 0.55;
    for (let column = 0; column < columns; column += 1) {
      const x = (column - (columns - 1) / 2) * (width / (columns + 0.35));
      const window = boxMesh(0.16, 0.2, 0.04, windowColor, 'window');
      window.position.set(x, y, depth / 2 + 0.02);
      group.add(window);
      if (shutters) {
        const left = boxMesh(0.05, 0.22, 0.03, trimColor, 'shutter');
        left.position.set(x - 0.12, y, depth / 2 + 0.025);
        group.add(left);
        const right = boxMesh(0.05, 0.22, 0.03, trimColor, 'shutter');
        right.position.set(x + 0.12, y, depth / 2 + 0.025);
        group.add(right);
      }
    }
  }
}

function buildBuilding(
  building: BlockBuilding,
  def: BuildingDef,
  style: StyleDef,
  block: BlockLayout,
): THREE.Group {
  const { metrics } = block;
  const tile = metrics.tile;
  const width = building.w * tile - metrics.wallInset * 2;
  const depth = building.d * tile - metrics.wallInset * 2;
  const floors = Math.max(1, building.floors ?? def.floors ?? 1);
  const height = floors * metrics.floorHeight;
  const baseY = 0.08;
  const wallColor = def.wallColor ?? style.facadeKit.wallColor;
  const trimColor = def.trimColor ?? style.facadeKit.trimColor;
  const roofColor = def.roofColor ?? style.roofKit.color;
  const roofShape = def.roofShape ?? style.roofKit.shape;
  const extras = new Set(def.extras ?? []);

  const group = new THREE.Group();
  group.name = `building:${building.id}`;

  const foundation = boxMesh(width + 0.12, 0.08, depth + 0.12, trimColor, 'foundation');
  foundation.position.y = 0.04;
  group.add(foundation);

  const wall = boxMesh(width, height, depth, wallColor, 'wall');
  wall.position.y = baseY + height / 2;
  group.add(wall);

  addWindows(
    group,
    width,
    depth,
    floors,
    metrics.floorHeight,
    baseY,
    style.facadeKit.windowColor,
    trimColor,
    extras.has('shutters'),
  );

  const door = boxMesh(0.18, 0.3, 0.05, trimColor, 'door');
  door.position.set(0, baseY + 0.15, depth / 2 + 0.03);
  group.add(door);

  if (extras.has('porch')) {
    const slab = boxMesh(0.5, 0.04, 0.22, trimColor, 'porch');
    slab.position.set(0, 0.11, depth / 2 + 0.12);
    group.add(slab);
    for (const side of [-0.2, 0.2]) {
      const post = boxMesh(0.04, 0.3, 0.04, wallColor, 'porch-post');
      post.position.set(side, 0.25, depth / 2 + 0.2);
      group.add(post);
    }
  }

  if (extras.has('flowers')) {
    for (const x of [-0.24, 0, 0.24]) {
      const flower = boxMesh(0.08, 0.08, 0.08, style.palette.accent, 'flower');
      flower.position.set(x, 0.1, depth / 2 + 0.12);
      group.add(flower);
    }
  }

  if (extras.has('awning')) {
    const awning = boxMesh(width * 0.72, 0.03, 0.3, style.palette.accent, 'awning');
    awning.position.set(0, baseY + 0.55, depth / 2 + 0.13);
    awning.rotation.x = -0.32;
    group.add(awning);
  }

  if (extras.has('balcony')) {
    const balconyY = baseY + metrics.floorHeight * Math.min(floors - 1, 1) + 0.06;
    const slab = boxMesh(width * 0.7, 0.04, 0.18, trimColor, 'balcony');
    slab.position.set(0, balconyY + 0.02, depth / 2 + 0.09);
    group.add(slab);
    for (const x of [-width * 0.3, -width * 0.1, width * 0.1, width * 0.3]) {
      const bar = boxMesh(0.025, 0.14, 0.025, trimColor, 'balcony-rail');
      bar.position.set(x, balconyY + 0.1, depth / 2 + 0.16);
      group.add(bar);
    }
  }

  if (extras.has('siding')) {
    // Clapboard: thin, slightly darker boards across the front and sides.
    const boardColor = `#${new THREE.Color(wallColor).multiplyScalar(0.86).getHexString()}`;
    for (let y = baseY + 0.1; y < baseY + height - 0.04; y += 0.12) {
      const front = boxMesh(width + 0.01, 0.014, 0.012, boardColor, 'siding');
      front.position.set(0, y, depth / 2 + 0.006);
      group.add(front);
      for (const side of [-1, 1]) {
        const board = boxMesh(0.012, 0.014, depth + 0.01, boardColor, 'siding');
        board.position.set((side * (width + 0.012)) / 2, y, 0);
        group.add(board);
      }
    }
  }

  if (extras.has('cornice')) {
    const cornice = boxMesh(width + 0.1, 0.07, depth + 0.1, trimColor, 'cornice');
    cornice.position.y = baseY + height - 0.035;
    group.add(cornice);
  }

  if (extras.has('lowWall')) {
    for (const side of [-1, 1]) {
      const wallPiece = boxMesh(0.06, 0.16, depth + 0.24, trimColor, 'garden-wall');
      wallPiece.position.set((side * (width + 0.26)) / 2, 0.08, 0);
      group.add(wallPiece);
    }
  }

  const roof = buildRoof(
    roofShape,
    width + style.roofKit.overhang * 2,
    depth + style.roofKit.overhang * 2,
    roofHeight(roofShape, width, style.roofKit.pitch),
    roofColor,
  );
  roof.position.y = baseY + height;
  group.add(roof);

  if (extras.has('chimney')) {
    const chimney = boxMesh(0.1, 0.3, 0.1, trimColor, 'chimney');
    chimney.position.set(width * 0.22, baseY + height + 0.28, -depth * 0.16);
    group.add(chimney);
  }

  const position = tileCenter(building.x, building.z, building.w, building.d, block);
  group.position.set(position.x, 0, position.z);
  return group;
}

function buildLandmark(def: LandmarkDef, block: BlockLayout): THREE.Group {
  const group = new THREE.Group();
  group.name = `landmark:${def.kind}`;

  if (def.kind === 'pavilion') {
    const base = boxMesh(1.3, 0.12, 1.3, def.color, 'pavilion-base');
    base.position.y = 0.06;
    group.add(base);
    for (const x of [-0.45, 0.45]) {
      for (const z of [-0.45, 0.45]) {
        const column = boxMesh(0.1, 0.95, 0.1, def.color, 'pavilion-column');
        column.position.set(x, 0.6, z);
        group.add(column);
      }
    }
    const roof = buildRoof('hip', 1.18, 1.18, 0.5, def.accent);
    roof.position.y = 1.08;
    group.add(roof);
    const lantern = boxMesh(0.24, 0.42, 0.24, def.color, 'pavilion-lantern');
    lantern.position.y = 1.8;
    group.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.26, 6), material(def.accent));
    cap.position.y = 2.12;
    group.add(cap);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), material(def.accent));
    finial.position.y = 2.3;
    group.add(finial);
  } else if (def.kind === 'fortTower') {
    const body = boxMesh(0.7, 0.95, 0.7, def.color, 'fort-body');
    body.position.y = 0.48;
    group.add(body);
    const roof = buildRoof('battlement', 0.78, 0.78, 0.1, def.accent);
    roof.position.y = 0.96;
    group.add(roof);
    const slit = boxMesh(0.1, 0.22, 0.04, neutralStyle.facadeKit.windowColor, 'fort-window');
    slit.position.set(0, 0.66, 0.36);
    group.add(slit);
    const door = boxMesh(0.2, 0.32, 0.04, def.accent, 'fort-door');
    door.position.set(0, 0.2, 0.36);
    group.add(door);
  } else if (def.kind === 'lighthouse') {
    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.3, 1.05, 8),
      material(def.color),
    );
    tower.position.y = 0.53;
    tower.name = 'lighthouse-tower';
    group.add(tower);
    for (const y of [0.35, 0.7]) {
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.245, 0.27, 0.16, 8),
        material(def.accent),
      );
      band.position.y = y;
      group.add(band);
    }
    const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.18, 8), material(def.accent));
    lantern.position.y = 1.14;
    group.add(lantern);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.2, 8), material(def.color));
    cap.position.y = 1.33;
    group.add(cap);
    const door = boxMesh(0.16, 0.26, 0.04, def.accent, 'lighthouse-door');
    door.position.set(0, 0.16, 0.29);
    group.add(door);
  } else if (def.kind === 'waterTower') {
    const legHeight = 1.05;
    for (const x of [-0.3, 0.3]) {
      for (const z of [-0.3, 0.3]) {
        const leg = boxMesh(0.06, legHeight, 0.06, def.color, 'tower-leg');
        leg.position.set(x, legHeight / 2, z);
        group.add(leg);
      }
    }
    for (const z of [-0.3, 0.3]) {
      const brace = boxMesh(0.66, 0.035, 0.035, def.color, 'tower-brace');
      brace.position.set(0, 0.5, z);
      group.add(brace);
    }
    for (const x of [-0.3, 0.3]) {
      const brace = boxMesh(0.035, 0.035, 0.66, def.color, 'tower-brace');
      brace.position.set(x, 0.5, 0);
      group.add(brace);
    }
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.46, 14), material(def.color));
    tank.position.y = legHeight + 0.23;
    tank.name = 'tower-tank';
    group.add(tank);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.43, 0.43, 0.1, 14), material(def.accent));
    band.position.y = legHeight + 0.23;
    group.add(band);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.24, 14), material(def.color));
    cap.position.y = legHeight + 0.58;
    group.add(cap);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), material(def.accent));
    finial.position.y = legHeight + 0.72;
    group.add(finial);
    const ladder = boxMesh(0.08, legHeight, 0.02, def.accent, 'tower-ladder');
    ladder.position.set(0, legHeight / 2, 0.31);
    group.add(ladder);
  } else {
    const marker = boxMesh(0.8, 0.8, 0.8, def.color, 'landmark-marker');
    marker.position.y = 0.4;
    group.add(marker);
  }

  const position = tileCenter(
    block.landmark.x,
    block.landmark.z,
    block.landmark.w,
    block.landmark.d,
    block,
  );
  group.position.set(position.x, 0, position.z);
  group.scale.setScalar(block.metrics.landmarkScale);
  return group;
}

function buildFurniture(def: FurnitureDef, kind: string): THREE.Group {
  const group = new THREE.Group();
  group.name = `furniture:${kind}`;

  if (kind === 'lamp') {
    const post = boxMesh(def.shape === 'stone' ? 0.09 : 0.05, 0.5, def.shape === 'stone' ? 0.09 : 0.05, def.color, 'lamp-post');
    post.position.y = 0.25;
    group.add(post);
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 10, 8),
      material(def.accent, { emissive: new THREE.Color(def.accent), emissiveIntensity: 0.45 }),
    );
    head.position.y = 0.54;
    group.add(head);
  } else if (kind === 'seat') {
    const slab = boxMesh(0.36, 0.05, 0.16, def.color, 'seat-slab');
    slab.position.y = 0.14;
    group.add(slab);
    const back = boxMesh(0.36, 0.14, 0.04, def.color, 'seat-back');
    back.position.set(0, 0.22, -0.06);
    group.add(back);
    for (const x of [-0.13, 0.13]) {
      const leg = boxMesh(0.03, 0.12, 0.03, def.color, 'seat-leg');
      leg.position.set(x, 0.06, 0);
      group.add(leg);
    }
    if (def.shape === 'parasol') {
      const pole = boxMesh(0.02, 0.55, 0.02, def.color, 'parasol-pole');
      pole.position.set(0, 0.3, -0.06);
      group.add(pole);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.14, 8), material(def.accent));
      canopy.position.set(0, 0.6, -0.06);
      group.add(canopy);
    }
  } else if (kind === 'planter') {
    const pot = boxMesh(0.16, 0.14, 0.16, def.color, 'planter-pot');
    pot.position.y = 0.07;
    group.add(pot);
    if (def.shape === 'palm') {
      const trunk = boxMesh(0.04, 0.32, 0.04, def.color, 'palm-trunk');
      trunk.position.y = 0.28;
      group.add(trunk);
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.1, 5), material(def.accent));
      crown.position.y = 0.46;
      group.add(crown);
    } else {
      const foliage = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), material(def.accent));
      foliage.position.y = 0.2;
      group.add(foliage);
    }
  } else {
    const marker = boxMesh(0.12, 0.12, 0.12, def.color, 'furniture-marker');
    marker.position.y = 0.06;
    group.add(marker);
  }

  return group;
}

function buildTree(style: StyleDef): THREE.Group {
  const group = new THREE.Group();
  group.name = 'tree';
  const trunk = boxMesh(0.06, 0.3, 0.06, '#6b4b2f', 'tree-trunk');
  trunk.position.y = 0.15;
  group.add(trunk);
  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.5, 7), material(style.palette.foliage));
  crown.position.y = 0.52;
  crown.name = 'tree-crown';
  group.add(crown);
  return group;
}

/**
 * Build one small street block in a style using only our own low-poly boxes,
 * prisms and cones. Missing models fall back to the neutral look and are
 * reported instead of breaking the scene.
 */
export function buildStyleBlock(style: StyleDef, block: BlockLayout): BuiltBlock {
  const group = new THREE.Group();
  group.name = `style-block:${style.id}`;
  const missing: string[] = [];
  const { metrics } = block;
  const tile = metrics.tile;
  const half = (block.size * tile) / 2;

  const ground = boxMesh(block.size * tile, 0.12, block.size * tile, style.palette.ground, 'ground');
  ground.position.y = -0.06;
  group.add(ground);

  const roadTiles = block.road.toX - block.road.fromX + 1;
  const road = boxMesh(roadTiles * tile, metrics.roadHeight, tile, style.palette.road, 'road');
  road.position.set(
    ((block.road.fromX + block.road.toX + 1) / 2) * tile - half,
    metrics.roadHeight / 2,
    (block.road.z + 0.5) * tile - half,
  );
  group.add(road);

  for (let index = 0; index < roadTiles; index += 2) {
    const dash = boxMesh(0.4, 0.01, 0.06, style.palette.sidewalk, 'road-dash');
    dash.position.set(
      (block.road.fromX + index + 0.5) * tile - half,
      metrics.roadHeight + 0.006,
      (block.road.z + 0.5) * tile - half,
    );
    group.add(dash);
  }

  for (const z of block.sidewalks) {
    const sidewalk = boxMesh(block.size * tile, metrics.sidewalkHeight, tile, style.palette.sidewalk, 'sidewalk');
    sidewalk.position.set(0, metrics.sidewalkHeight / 2, (z + 0.5) * tile - half);
    group.add(sidewalk);
  }

  const water = boxMesh(
    block.water.w * tile,
    0.08,
    block.water.d * tile,
    style.palette.water,
    'water',
  );
  const waterPosition = tileCenter(block.water.x, block.water.z, block.water.w, block.water.d, block);
  water.position.set(waterPosition.x, 0.02, waterPosition.z);
  group.add(water);

  for (const treeSpot of block.trees) {
    const tree = buildTree(style);
    const position = tileCenter(treeSpot.x, treeSpot.z, 1, 1, block);
    tree.position.set(position.x, 0, position.z);
    group.add(tree);
  }

  const buildings = new THREE.Group();
  buildings.name = 'buildings';
  for (const building of block.buildings) {
    const result = buildingDefFor(style, building.id);
    if (result.fallback) missing.push(`building:${building.id}`);
    buildings.add(buildBuilding(building, result.def ?? defaultBuildingDef(building), style, block));
  }
  group.add(buildings);

  const furniture = new THREE.Group();
  furniture.name = 'furniture';
  for (const slot of block.furniture) {
    const result = furnitureFor(style, slot.kind);
    if (result.fallback) missing.push(`furniture:${slot.kind}`);
    const def = result.def;
    if (!def) continue;
    const item = buildFurniture(def, slot.kind);
    const position = tileCenter(slot.x, slot.z, 1, 1, block);
    item.position.set(position.x, metrics.sidewalkHeight, position.z);
    item.scale.setScalar(metrics.propScale);
    furniture.add(item);
  }
  group.add(furniture);

  const landmark = landmarkFor(style);
  if (landmark) {
    group.add(buildLandmark(landmark, block));
  } else {
    missing.push('landmark');
  }

  return { group, missing };
}
