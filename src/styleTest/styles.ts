import stylesJson from '../data/styles.json';

export interface StylePalette {
  ground: string;
  road: string;
  sidewalk: string;
  sky: string;
  foliage: string;
  water: string;
  accent: string;
}

export interface RoofKit {
  shape: string;
  color: string;
  pitch: number;
  overhang: number;
}

export interface FacadeKit {
  shape: string;
  wallColor: string;
  trimColor: string;
  windowColor: string;
  windowRatio: number;
}

export interface FurnitureDef {
  kind: string;
  shape: string;
  color: string;
  accent: string;
}

export interface LandmarkDef {
  id: string;
  nameKey: string;
  kind: string;
  color: string;
  accent: string;
  footprint: { w: number; d: number };
}

export interface BuildingDef {
  id: string;
  category: string;
  nameKey: string;
  wallColor?: string;
  trimColor?: string;
  roofColor?: string;
  roofShape?: string;
  floors?: number;
  extras?: string[];
}

export interface StyleUnlock {
  mode: string;
  population: number;
}

export interface StyleDef {
  id: string;
  nameKey: string;
  descKey: string;
  palette: StylePalette;
  roofKit: RoofKit;
  facadeKit: FacadeKit;
  streetFurniture: FurnitureDef[];
  landmarks: LandmarkDef[];
  buildingDefs: BuildingDef[];
  unlock: StyleUnlock;
}

export interface BlockBuilding {
  id: string;
  category: string;
  x: number;
  z: number;
  w: number;
  d: number;
  floors?: number;
}

export interface BlockFurniture {
  kind: string;
  x: number;
  z: number;
}

export interface BlockLayout {
  size: number;
  metrics: {
    tile: number;
    floorHeight: number;
    wallInset: number;
    sidewalkHeight: number;
    roadHeight: number;
    propScale: number;
    landmarkScale: number;
  };
  road: { z: number; fromX: number; toX: number };
  sidewalks: number[];
  buildings: BlockBuilding[];
  furniture: BlockFurniture[];
  landmark: { x: number; z: number; w: number; d: number };
  water: { x: number; z: number; w: number; d: number };
  trees: Array<{ x: number; z: number }>;
}

export interface StylesFile {
  block: BlockLayout;
  neutral: StyleDef;
  styles: StyleDef[];
}

export const stylesFile = stylesJson as StylesFile;
export const blockLayout: BlockLayout = stylesFile.block;
export const neutralStyle: StyleDef = stylesFile.neutral;

export function getStyles(): StyleDef[] {
  return stylesFile.styles;
}

export function styleById(id: string): StyleDef | undefined {
  return stylesFile.styles.find((style) => style.id === id);
}

export function styleOrNeutral(id: string): StyleDef {
  return styleById(id) ?? neutralStyle;
}

interface Logger {
  warn: (message: string) => void;
}

export interface LookupResult<T> {
  def: T | null;
  fallback: boolean;
}

function lookup<T extends { id: string }>(items: T[], id: string): T | undefined {
  return items.find((item) => item.id === id);
}

/** Missing models must never crash the scene: use the neutral look and log it. */
export function buildingDefFor(
  style: StyleDef,
  buildingId: string,
  logger: Logger = console,
): LookupResult<BuildingDef> {
  const def = lookup(style.buildingDefs, buildingId);
  if (def) return { def, fallback: false };
  logger.warn(`[styles] style "${style.id}" has no model for "${buildingId}"; using the neutral look.`);
  return { def: lookup(neutralStyle.buildingDefs, buildingId) ?? null, fallback: true };
}

export function furnitureFor(
  style: StyleDef,
  kind: string,
  logger: Logger = console,
): LookupResult<FurnitureDef> {
  const def = style.streetFurniture.find((item) => item.kind === kind);
  if (def) return { def, fallback: false };
  logger.warn(`[styles] style "${style.id}" has no ${kind}; using the neutral look.`);
  return {
    def: neutralStyle.streetFurniture.find((item) => item.kind === kind) ?? null,
    fallback: true,
  };
}

export function landmarkFor(style: StyleDef): LandmarkDef | null {
  return style.landmarks[0] ?? null;
}

const PALETTE_KEYS: Array<keyof StylePalette> = [
  'ground',
  'road',
  'sidewalk',
  'sky',
  'foliage',
  'water',
  'accent',
];

const HEX = /^#[0-9a-fA-F]{6}$/;

function isText(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * Pure data check used by the tests and the phase review. Returns one line per
 * problem so a broken style is easy to fix.
 */
export function validateStylesFile(file: StylesFile): string[] {
  const errors: string[] = [];

  if (!file || typeof file !== 'object') return ['styles.json is not an object'];
  const block = file.block;
  if (!block) errors.push('block: missing');
  if (block && !(block.size > 0)) errors.push('block.size: must be greater than 0');

  const blockIds = new Set(block?.buildings?.map((building) => building.id) ?? []);
  const furnitureKinds = new Set(block?.furniture?.map((item) => item.kind) ?? []);

  const styles = file.styles ?? [];
  if (styles.length === 0) errors.push('styles: at least one style is required');

  const ids = new Set<string>();
  for (const style of styles) {
    const path = `styles[${style.id ?? ids.size}]`;
    if (!isText(style.id)) errors.push(`${path}.id: missing`);
    if (ids.has(style.id)) errors.push(`${path}.id: duplicate "${style.id}"`);
    ids.add(style.id);
    if (style.id === 'neutral') errors.push(`${path}.id: "neutral" is reserved`);
    if (!isText(style.nameKey)) errors.push(`${path}.nameKey: missing`);
    if (!isText(style.descKey)) errors.push(`${path}.descKey: missing`);

    for (const key of PALETTE_KEYS) {
      const value = style.palette?.[key];
      if (!isText(value) || !HEX.test(value)) errors.push(`${path}.palette.${key}: expected a #rrggbb colour`);
    }

    if (!isText(style.roofKit?.shape)) errors.push(`${path}.roofKit.shape: missing`);
    if (!isText(style.roofKit?.color) || !HEX.test(style.roofKit.color)) {
      errors.push(`${path}.roofKit.color: expected a #rrggbb colour`);
    }
    if (!isText(style.facadeKit?.wallColor) || !HEX.test(style.facadeKit.wallColor)) {
      errors.push(`${path}.facadeKit.wallColor: expected a #rrggbb colour`);
    }

    const furniture = style.streetFurniture ?? [];
    for (const kind of furnitureKinds) {
      if (!furniture.some((item) => item.kind === kind)) errors.push(`${path}.streetFurniture: missing "${kind}"`);
    }
    for (const item of furniture) {
      if (!isText(item.shape)) errors.push(`${path}.streetFurniture[${item.kind}].shape: missing`);
      if (!isText(item.color) || !HEX.test(item.color)) {
        errors.push(`${path}.streetFurniture[${item.kind}].color: expected a #rrggbb colour`);
      }
    }

    const landmarks = style.landmarks ?? [];
    if (landmarks.length === 0) errors.push(`${path}.landmarks: at least one landmark is required`);
    for (const landmark of landmarks) {
      if (!isText(landmark.kind)) errors.push(`${path}.landmarks[${landmark.id}].kind: missing`);
      if (!isText(landmark.nameKey)) errors.push(`${path}.landmarks[${landmark.id}].nameKey: missing`);
      if (!landmark.footprint?.w || !landmark.footprint?.d) {
        errors.push(`${path}.landmarks[${landmark.id}].footprint: missing`);
      }
    }

    for (const buildingId of blockIds) {
      const def = style.buildingDefs?.find((item) => item.id === buildingId);
      if (!def) {
        errors.push(`${path}.buildingDefs: missing "${buildingId}"`);
        continue;
      }
      const building = block.buildings.find((item) => item.id === buildingId);
      if (building && def.category !== building.category) {
        errors.push(`${path}.buildingDefs[${buildingId}].category: expected "${building.category}"`);
      }
    }

    if (!isText(style.unlock?.mode)) errors.push(`${path}.unlock.mode: missing`);
    if (typeof style.unlock?.population !== 'number') errors.push(`${path}.unlock.population: missing`);
  }

  return errors;
}
