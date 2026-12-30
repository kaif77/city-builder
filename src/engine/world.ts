import { emptyBuilders, type BuildersState } from './buildersState';
import type { AnimalsState } from './animals';
import type { DecisionState } from './decisions';
import type { SurprisesState } from './surprises';
import type { WearState } from './wear';
import type { NeedRecord } from './cityNeeds';
import balance from '../data/balance.json';
import budgetConfig from '../data/budget.json';
import type { EconomyState } from './budget';
import { defaultFunding } from './funding';
import { defaultCredit } from './loans';
import { defaultPolicies } from './policies';
import terrainData from '../data/terrain.json';
import { RoadNetwork } from './roadGraph';
import type { ZoneLot } from './lots';
import type { BuildingRecord, Demand } from './buildings';
import type { PowerLine, UtilityRecord } from './utilities';
import type { ServiceRecord } from './services';
import type { CustomMap } from './mapEditor';
import type { FireRecord, RuinRecord } from './fire';
import type { HealthRecord } from './health';
import type { EducationRecord } from './education';
import type { DeathWaiting } from './deathcare';
import type { ChronicleState } from './chronicle';
import type { FeedState } from './feed';
import type { WeatherState } from './weather';
import type { TourismState } from './tourism';
import type { ProgressionState } from './progression';
import type { IndustryState } from './industry';
import type { TownsState, TradeState } from './region';
import type { DisasterState } from './disasters';
import type { TransitState } from './transit';
import type { TrafficControl } from './trafficControl';
import type { ScenarioState } from './scenarios';
import type { QuestState } from './quests';
import type { DistrictRecord } from './districts';
import type { DecorItem } from './decor';
import type { LandmarkRecord } from './landmarks';
import type { ManagerState } from './manager';

export type ModeId = 'sandbox' | 'classic' | 'tough' | 'scenario';
export type DifficultyId = 'casual' | 'advanced';

export interface TileCoord {
  x: number;
  z: number;
}

export interface TreeInstance {
  x: number;
  z: number;
  height: number;
  variant: number;
}

export interface SceneryInstance {
  id: string;
  nameKey: string;
  x: number;
  z: number;
  w: number;
  d: number;
  builtByPlayer: boolean;
  /** True once the player bulldozed it (kept so undo can bring it back). */
  removed?: boolean;
}

export interface WorldMeta {
  mapId: string;
  mapNameKey: string;
  mapVersion: number;
  size: number;
  seed: number;
  cityName: string;
  styleId: string;
  mode: ModeId;
  difficulty: DifficultyId;
  startYear: number;
  /** Days of the calendar before Day 1: 59 when the city begins on 1 March. Absent in older cities (1 January). */
  calendarOffset?: number;
  /** Extra start money for hard maps, e.g. 0.2 = +20 %. */
  startBonus?: number;
}

export interface Occupant {
  kind: 'scenery' | 'road' | 'building';
  nameKey: string;
  id: string;
  protected?: boolean;
}

export interface EdgeConnection {
  kind: string;
  x: number;
  z: number;
  labelKey: string;
}

/**
 * A city that stopped being a city: approval below the mode's floor on the last day of the month for
 * `months` months in a row (game-modes.md §19, answer 16a). Saved in version 24 so a reloaded city
 * still shows its takeover screen rather than quietly playing on.
 */
export interface WorldEnding {
  kind: 'takeover';
  day: number;
  months: number;
}

export interface WorldInit {
  meta: WorldMeta;
  heights: Float32Array;
  types: Uint8Array;
  waterLevels: Float32Array;
  trees: TreeInstance[];
  scenery: SceneryInstance[];
  start: { x: number; z: number };
  edgeConnections?: EdgeConnection[];
  /** A player-made map, when the ground came from one (map-editor.md §10, Phase 14B). */
  customMap?: CustomMap;
}

export interface TerrainTypeDef {
  id: string;
  nameKey: string;
  color: string;
  /** The colour on the map, when it is calmer than `color`. */
  ground?: string;
  buildCostMult: number;
  treeGrowth: number;
}

const TYPES = terrainData.types as TerrainTypeDef[];
const TYPE_INDEX = new Map(TYPES.map((type, index) => [type.id, index]));
export const TERRAIN_TYPES = TYPES;
export const TERRAIN = balance.terrain;
export const CELL_METERS = TERRAIN.cellMeters;
export const CELL_AREA = CELL_METERS * CELL_METERS;

export function terrainTypeIndex(id: string): number {
  return TYPE_INDEX.get(id) ?? 0;
}

export function terrainTypeAt(index: number): TerrainTypeDef {
  return TYPES[index] ?? TYPES[0];
}

const keyOf = (x: number, z: number) => `${x},${z}`;

/** A set of cells that counts its own changes, so a sum over the streets knows when it is out of date. */
export class CellSet extends Set<number> {
  version = 0;

  add(value: number): this {
    if (!this.has(value)) this.version = (this.version || 0) + 1;
    return super.add(value);
  }

  delete(value: number): boolean {
    const had = super.delete(value);
    if (had) this.version += 1;
    return had;
  }

  clear(): void {
    if (this.size > 0) this.version += 1;
    super.clear();
  }
}

/**
 * The real world for Phase 1: one height per grid corner, one ground type and
 * one water level per cell, plus trees, scenery and future road/building cells.
 * It is plain TypeScript so every rule can be tested without a browser.
 */
export class TerrainWorld {
  readonly size: number;
  readonly sizePlus: number;
  readonly cellMeters = CELL_METERS;
  readonly areaMeters: number;
  readonly meta: WorldMeta;
  readonly heights: Float32Array;
  readonly types: Uint8Array;
  readonly waterLevels: Float32Array;
  readonly trees: TreeInstance[];
  readonly scenery: SceneryInstance[];
  readonly start: { x: number; z: number };
  readonly edgeConnections: EdgeConnection[];
  /**
   * The map this world was made from, when it was a player's own map. The world aliases its arrays,
   * and a save carries it, so a city built on a custom map still needs no map library on load.
   */
  readonly customMap?: CustomMap;

  treasury: number | null;
  population = 0;
  /** Tax rates, service funding and the treasury warning (Phase 5). Saved with the city. */
  economy: EconomyState = {
    taxRates: {
      homes: budgetConfig.taxes.defaultRate,
      shops: budgetConfig.taxes.defaultRate,
      offices: budgetConfig.taxes.defaultRate,
      industry: budgetConfig.taxes.defaultRate,
    },
    funding: defaultFunding(),
    loans: [],
    credit: defaultCredit(),
    policies: defaultPolicies(),
    history: [],
    warning: 'none',
    warningDays: 0,
  };
  styleId: string;

  private readonly occupancy = new Map<number, Occupant>();
  readonly roadCells = new CellSet();
  /** Road graph (nodes + edges). It keeps `roadCells` in step, so terrain tools stay locked out. */
  readonly roads = new RoadNetwork({
    claim: (index) => {
      this.roadCells.add(index);
      this.invalidateLots();
    },
    release: (index) => {
      this.roadCells.delete(index);
      this.invalidateLots();
    },
  });
  readonly buildingCells = new Map<number, Occupant>();
  /** Zone bytes: 0 = unzoned, otherwise `(typeIndex + 1) << 4 | densityIndex` (zones.ts). */
  readonly zones: Uint8Array;
  /**
   * Districts (Phase 13): one district number per cell, 0 for the City's own unpainted land, plus
   * the district records themselves. Always allocated, so every read is cheap; saved in version 22.
   */
  districts: DistrictRecord[] = [];
  readonly districtCells: Uint16Array;
  nextDistrictId = 1;
  /** One prop per cell on the tile grid (Phase 13B). Saved. */
  decor: DecorItem[] = [];
  nextDecorId = 1;
  /**
   * The painted ground material per cell (Phase 13B): 0 is the ground's own, 1–8 a material from
   * `surfaces.json`. Allocated lazily so a city that never paints one saves nothing. Saved.
   */
  surfaces: Uint8Array | null = null;
  /** The five landmark cards, one of each at most (Phase 13B). Saved. */
  landmarks: LandmarkRecord[] = [];
  nextLandmarkId = 1;
  /** The district manager, when one is hired (Phase 13B). Saved. */
  manager: ManagerState | null = null;
  /** Cards the player has already seen, behind the catalogue's New badge (Phase 13B). Saved. */
  catalogueSeen: string[] = [];
  private decorRevisionCounter = 0;
  private surfaceRevisionCounter = 0;
  private landmarkRevisionCounter = 0;
  private districtRevisionCounter = 0;
  /** Lots worked out from the zone bytes (lots.ts). Rebuilt only when something they read changes. */
  lots: ZoneLot[] = [];
  lotsDirty = true;
  /** Growth buildings (buildings.ts). Saved, unlike the lots, which are worked out again. */
  buildings: BuildingRecord[] = [];
  nextBuildingId = 1;
  /** Utility plants, towers, outfalls and landfills (Phase 4). Saved. */
  utilities: UtilityRecord[] = [];
  nextUtilityId = 1;
  /** Power lines over empty land (Phase 4). Saved. */
  powerLines: PowerLine[] = [];
  nextLineId = 1;
  /** Service buildings (Phase 6): schools, clinics, stations, cemeteries and parks. Saved. */
  services: ServiceRecord[] = [];
  nextServiceId = 1;
  /**
   * The crime grid (Phase 6, P-6.4): one 0–100 value per coarse cell (128 × 128 at most). Made on
   * first use by `crime.ts` and saved with the city. Saved.
   */
  crimeGrid: Float32Array | null = null;
  /** Buildings on fire, and the burnt footprints the fire left behind (P-6.5). Saved. */
  fires: FireRecord[] = [];
  ruins: RuinRecord[] = [];
  /**
   * The disasters (Phase 10): what is running, the wrecked street tiles, the flooded buildings, the
   * approval dip and the Sandbox restore snapshot. Made on first use, so a save from before version
   * 19 loads with no disaster. Saved.
   */
  disasters: DisasterState | null = null;
  /**
   * The cell indices of the wrecked street tiles, kept beside the saved list so a road walk can ask
   * in constant time (a wrecked tile is closed until it is repaired, `disasters.md` §2). Rebuilt
   * from `disasters.wrecked` on load; never saved on its own.
   */
  readonly wreckedCells = new CellSet();
  /**
   * Bus stops and lines (Phase 11, P-11.4). Made on first use, so a save from before version 20 loads
   * with no bus. Saved.
   */
  transit: TransitState | null = null;
  /** Bumped on every bus edit, so the traffic model knows its report is stale. Not saved. */
  transitVersion = 0;
  /** Signals, stop signs, give-way signs and no-left-turns (Phase 11, P-11.3). Saved. */
  trafficControls: TrafficControl[] | null = null;
  /** Bumped on every control edit, so the traffic model knows its report is stale. Not saved. */
  trafficControlVersion = 0;
  /**
   * How many cars are parked at each building's kerb (Phase 11, P-11.2). Only counts are kept; the
   * cars themselves are drawn from the flows. Saved.
   */
  parkedCars: Record<string, number> = {};
  /**
   * The campaign, challenge or Daily Challenge the city is playing (Phase 12). Null in free play,
   * which is every city built before version 21. Saved.
   */
  scenario: ScenarioState | null = null;
  /**
   * The seasonal quest engine (Phase 12, P-12.7): the season and the rewards already paid. Made on
   * first use, so a save from before it needs no migration step of its own. Saved.
   */
  quests: QuestState | null = null;
  /** Who is ill in which building, and for how many days nobody has treated them (P-6.6). Saved. */
  health: HealthRecord[] = [];
  /** Every home's pupils per school level, their term progress and their graduates (P-6.7). Saved. */
  education: EducationRecord[] = [];
  /** Bodies waiting to be collected at each home (P-6.8). Saved. */
  deathcare: DeathWaiting[] = [];
  /** Fractional deaths carried between days, so a small city still buries now and then. Saved. */
  deathsCarried = 0;
  /**
   * The stage ladder and the unlock list (P-7.4). Made on first use from the city's population, so
   * a save from before version 15 needs no migration step of its own. Saved.
   */
  progression: ProgressionState | null = null;
  /**
   * The city's short history and the day it was last compared with (P-7.5). Made on first use, so a
   * save from before it needs no migration step of its own. Saved.
   */
  chronicle: ChronicleState | null = null;

  /**
   * Set when the city is voted out (Phase 14, answer 16a). Null while the city is playing; once set,
   * the game shows the takeover screen and stops the clock.
   */
  ending: WorldEnding | null = null;
  /**
   * Months in a row, up to this one, in which the month's last day found approval below the mode's
   * floor (Phase 14, answer 16a). Saved, so a reload never resets a city's run of bad months.
   */
  lowApprovalMonths = 0;
  /** What people have been missing, for how long, and what it costs (cityNeeds.ts). Saved. */
  needs: NeedRecord[] = [];
  /** Days this city has had 1,000 residents or more: new troubles begin one after the other (growingCare.ts). Saved. */
  careDays = 0;
  /** The city cat and the runaway goat (animals.ts), only for fun. Saved. */
  animals: AnimalsState = { on: true, name: null, turn: 0, spot: null, left: 0, hinted: false, album: [], escapeDay: null, rest: 0, goat: null };
  /** Surprises and running jokes (surprises.ts), only for fun. Saved. */
  surprises: SurprisesState = { on: true, next: 6, turn: 0, told: { gary: 0, pothole: 0, cone: 0, pigeon: 0, house: 0 }, statue: false, mood: 'polished', gary: null, pothole: null, rival: { times: 0, day: 0 }, door: null, houseDay: 0, duckDay: null, big: null };
  /** The open question, what was decided and how often people ask (decisions.ts). Saved. */
  decisions: DecisionState = { pace: 'normal', next: 5, open: null, effects: [], asked: [], count: 0 };
  /** Automatic repair and the pause between two breakdowns (wear.ts). Saved. */
  wear: WearState = { auto: false, gap: 0, offered: false };
  /** The city's builder teams and the line in front of them (builders.ts). Saved. */
  builders: BuildersState = emptyBuilders();
  /** The demand bars as they stand now, on their way to what the formula says. Null until the first hour. Saved. */
  demandNow: Demand | null = null;
  /**
   * The city feed (Phase 8): the last posts, their cooldowns and the read marker. Made on first use,
   * so a save from before this piece loads with an empty feed.
   */
  feed: FeedState | null = null;
  /** Seasons and weather (Phase 15B); null until the day tick or a load fills it. */
  weather: WeatherState | null = null;
  /** Tourism (Phase 15B): the score, the daily visitors and the module switch. Made on first use. */
  tourism: TourismState | null = null;
  /**
   * Industry chains, goods and the shop shelves (Phase 9). Made on first use, so a save from before
   * version 17 loads with an empty warehouse.
   */
  industry: IndustryState | null = null;
  /** The city's trade ledger and the contracts the player signed (Phase 9). */
  trade: TradeState | null = null;
  /** The neighbour towns, their relationship scores and the deals (Phase 9). */
  towns: TownsState | null = null;
  private utilityRevisionCounter = 0;
  private serviceRevisionCounter = 0;
  private crimeRevisionCounter = 0;
  private fireRevisionCounter = 0;
  private healthRevisionCounter = 0;
  private educationRevisionCounter = 0;
  private deathcareRevisionCounter = 0;
  private revisionCounter = 0;
  private zoneRevisionCounter = 0;
  private lotRevisionCounter = 0;
  private buildingRevisionCounter = 0;

  constructor(init: WorldInit) {
    this.size = init.meta.size;
    this.sizePlus = this.size + 1;
    this.areaMeters = this.size * CELL_METERS;
    this.meta = init.meta;
    this.styleId = init.meta.styleId;
    this.heights = init.heights;
    this.types = init.types;
    this.waterLevels = init.waterLevels;
    this.trees = init.trees;
    this.scenery = init.scenery;
    this.start = init.start;
    this.edgeConnections = init.edgeConnections ?? [];
    this.customMap = init.customMap;
    this.treasury = startMoneyWithBonus(init.meta.mode, init.meta.startBonus ?? 0);
    this.zones = new Uint8Array(this.size * this.size);
    this.districtCells = new Uint16Array(this.size * this.size);
    this.chunkCells = TERRAIN.canvas.chunkCells;
    this.chunksPerSide = Math.ceil(this.size / this.chunkCells);
    for (const item of this.scenery) {
      if (!item.removed) this.occupyScenery(item);
    }
    this.markAllDirty();
  }

  readonly chunkCells: number;
  readonly chunksPerSide: number;
  /** Chunks whose mesh must be rebuilt; the renderer drains this set. */
  readonly dirtyChunks = new Set<number>();

  chunkOf(x: number, z: number): number {
    return Math.floor(z / this.chunkCells) * this.chunksPerSide + Math.floor(x / this.chunkCells);
  }

  /** Mark the chunks touching a cell box (plus a one-cell border for shared corners). */
  markDirty(x0: number, z0: number, x1: number, z1: number): void {
    const cx0 = Math.max(0, Math.floor((Math.min(x0, x1) - 1) / this.chunkCells));
    const cz0 = Math.max(0, Math.floor((Math.min(z0, z1) - 1) / this.chunkCells));
    const cx1 = Math.min(this.chunksPerSide - 1, Math.floor((Math.max(x0, x1) + 1) / this.chunkCells));
    const cz1 = Math.min(this.chunksPerSide - 1, Math.floor((Math.max(z0, z1) + 1) / this.chunkCells));
    for (let cz = cz0; cz <= cz1; cz += 1) {
      for (let cx = cx0; cx <= cx1; cx += 1) this.dirtyChunks.add(cz * this.chunksPerSide + cx);
    }
  }

  markCellsDirty(cells: Iterable<{ x: number; z: number }>): void {
    let x0 = Infinity;
    let z0 = Infinity;
    let x1 = -Infinity;
    let z1 = -Infinity;
    for (const cell of cells) {
      x0 = Math.min(x0, cell.x);
      z0 = Math.min(z0, cell.z);
      x1 = Math.max(x1, cell.x);
      z1 = Math.max(z1, cell.z);
    }
    if (Number.isFinite(x0)) this.markDirty(x0, z0, x1, z1);
  }

  markAllDirty(): void {
    for (let i = 0; i < this.chunksPerSide * this.chunksPerSide; i += 1) this.dirtyChunks.add(i);
  }

  private occupyScenery(item: SceneryInstance): void {
    for (let dx = 0; dx < item.w; dx += 1) {
      for (let dz = 0; dz < item.d; dz += 1) {
        if (this.inBounds(item.x + dx, item.z + dz)) {
          this.occupancy.set(this.cellIndex(item.x + dx, item.z + dz), {
            kind: 'scenery',
            nameKey: item.nameKey,
            id: item.id,
          });
        }
      }
    }
  }

  sceneryById(id: string): SceneryInstance | undefined {
    return this.scenery.find((item) => item.id === id);
  }

  /** Ground height in metres at any point, in cell units (bilinear between corners). */
  heightAt(cx: number, cz: number): number {
    const x = Math.min(this.size, Math.max(0, cx));
    const z = Math.min(this.size, Math.max(0, cz));
    const x0 = Math.min(this.size - 1, Math.floor(x));
    const z0 = Math.min(this.size - 1, Math.floor(z));
    const fx = x - x0;
    const fz = z - z0;
    const h00 = this.cornerHeight(x0, z0);
    const h10 = this.cornerHeight(x0 + 1, z0);
    const h01 = this.cornerHeight(x0, z0 + 1);
    const h11 = this.cornerHeight(x0 + 1, z0 + 1);
    return h00 * (1 - fx) * (1 - fz) + h10 * fx * (1 - fz) + h01 * (1 - fx) * fz + h11 * fx * fz;
  }

  /**
   * Ground height exactly as the drawn terrain has it, in cell units.
   *
   * The terrain mesh splits every cell along its flatter diagonal (`buildChunkMesh`), so this is not
   * the same as the bilinear `heightAt`: on a saddle the two differ by up to a quarter of the height
   * difference across the cell. Anything laid ON the ground — road surfaces, paint, islands — must
   * use this, or bumpy ground pokes through it (owner report 2026-11-15: a boulevard vanished when
   * zoomed in).
   */
  surfaceHeightAt(cx: number, cz: number): number {
    const x = Math.min(this.size, Math.max(0, cx));
    const z = Math.min(this.size, Math.max(0, cz));
    const x0 = Math.min(this.size - 1, Math.floor(x));
    const z0 = Math.min(this.size - 1, Math.floor(z));
    const fx = x - x0;
    const fz = z - z0;
    const ha = this.cornerHeight(x0, z0);
    const hb = this.cornerHeight(x0 + 1, z0);
    const hc = this.cornerHeight(x0, z0 + 1);
    const he = this.cornerHeight(x0 + 1, z0 + 1);
    if (Math.abs(ha - he) <= Math.abs(hb - hc)) {
      // Diagonal a–e: triangles (a, c, e) and (a, e, b).
      return fz >= fx ? ha + (hc - ha) * fz + (he - hc) * fx : ha + (hb - ha) * fx + (he - hb) * fz;
    }
    // Diagonal c–b: triangles (a, c, b) and (b, c, e).
    return fx + fz <= 1
      ? ha + (hc - ha) * fz + (hb - ha) * fx
      : he + (hc - he) * (1 - fx) + (hb - he) * (1 - fz);
  }

  /** True when a corner touches a cell that holds a building, road or scenery. */
  cornerLocked(x: number, z: number): boolean {
    for (let dz = -1; dz <= 0; dz += 1) {
      for (let dx = -1; dx <= 0; dx += 1) {
        const cx = x + dx;
        const cz = z + dz;
        if (this.inBounds(cx, cz) && this.isBlockedCell(cx, cz)) return true;
      }
    }
    return false;
  }

  get revision(): number {
    return this.revisionCounter;
  }

  touch(): number {
    this.revisionCounter += 1;
    return this.revisionCounter;
  }

  /**
   * Changes only when a zone cell changes, so the zone overlay is rebuilt for zoning and
   * nothing else — a dig or a road must not regenerate the whole overlay.
   */
  get zoneRevision(): number {
    return this.zoneRevisionCounter;
  }

  /** Bumped when zones are replaced wholesale (a save load or a test), never by other edits. */
  touchZoneRevision(): void {
    this.zoneRevisionCounter += 1;
    this.invalidateLots();
  }

  /**
   * The district overlay changes only when a district does, so painting a district does not rebuild
   * the whole zone overlay and vice versa (Phase 13).
   */
  get districtRevision(): number {
    return this.districtRevisionCounter;
  }

  touchDistricts(): void {
    this.districtRevisionCounter += 1;
    this.touch();
  }

  get decorRevision(): number {
    return this.decorRevisionCounter;
  }

  touchDecor(): void {
    this.decorRevisionCounter += 1;
    this.touch();
  }

  get surfaceRevision(): number {
    return this.surfaceRevisionCounter;
  }

  touchSurfaces(): void {
    this.surfaceRevisionCounter += 1;
    this.touch();
  }

  get landmarkRevision(): number {
    return this.landmarkRevisionCounter;
  }

  touchLandmarks(): void {
    this.landmarkRevisionCounter += 1;
    this.touch();
  }

  /** The lots changed (or might have): the next read works them out again. */
  invalidateLots(): void {
    this.lotsDirty = true;
  }

  get lotRevision(): number {
    return this.lotRevisionCounter;
  }

  commitLots(lots: ZoneLot[]): void {
    this.lots = lots;
    this.lotsDirty = false;
    this.lotRevisionCounter += 1;
  }

  get buildingRevision(): number {
    return this.buildingRevisionCounter;
  }

  /** A building was added, finished, occupied more cells or was bulldozed. */
  touchBuildings(): void {
    this.buildingRevisionCounter += 1;
    this.touch();
  }

  /** A utility was placed, finished, removed, or a power line changed. */
  get utilityRevision(): number {
    return this.utilityRevisionCounter;
  }

  touchUtilities(): void {
    this.utilityRevisionCounter += 1;
    this.touch();
  }

  /** A service building was placed, finished, removed, switched or extended. */
  get serviceRevision(): number {
    return this.serviceRevisionCounter;
  }

  /** Bumped when the crime grid moves, so the mood and the layer redraw. */
  get crimeRevision(): number {
    return this.crimeRevisionCounter;
  }

  touchCrime(): void {
    this.crimeRevisionCounter += 1;
  }

  get fireRevision(): number {
    return this.fireRevisionCounter;
  }

  touchFires(): void {
    this.fireRevisionCounter += 1;
  }

  get healthRevision(): number {
    return this.healthRevisionCounter;
  }

  touchHealth(): void {
    this.healthRevisionCounter += 1;
  }

  get educationRevision(): number {
    return this.educationRevisionCounter;
  }

  touchEducation(): void {
    this.educationRevisionCounter += 1;
  }

  get deathcareRevision(): number {
    return this.deathcareRevisionCounter;
  }

  touchDeathcare(): void {
    this.deathcareRevisionCounter += 1;
  }

  touchServices(): void {
    this.serviceRevisionCounter += 1;
    this.touch();
  }

  serviceById(id: string): ServiceRecord | undefined {
    return this.services.find((record) => record.id === id);
  }

  buildingById(id: string): BuildingRecord | undefined {
    return this.buildings.find((building) => building.id === id);
  }

  inBounds(x: number, z: number): boolean {
    return Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < this.size && z < this.size;
  }

  inCornerBounds(x: number, z: number): boolean {
    return Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < this.sizePlus && z < this.sizePlus;
  }

  cellIndex(x: number, z: number): number {
    return z * this.size + x;
  }

  cellFromIndex(index: number): { x: number; z: number } {
    return { x: index % this.size, z: Math.floor(index / this.size) };
  }

  cornerIndex(x: number, z: number): number {
    return z * this.sizePlus + x;
  }

  cornerHeight(x: number, z: number): number {
    if (!this.inCornerBounds(x, z)) return 0;
    return this.heights[this.cornerIndex(x, z)];
  }

  setCornerHeight(x: number, z: number, value: number): void {
    if (!this.inCornerBounds(x, z)) return;
    this.heights[this.cornerIndex(x, z)] = value;
  }

  /** Average of the four corners of a cell, in metres. */
  cellHeight(x: number, z: number): number {
    if (!this.inBounds(x, z)) return 0;
    const h = this.heights;
    const stride = this.sizePlus;
    const base = z * stride + x;
    return (h[base] + h[base + 1] + h[base + stride] + h[base + stride + 1]) / 4;
  }

  cellHeightAtIndex(index: number): number {
    const { x, z } = this.cellFromIndex(index);
    return this.cellHeight(x, z);
  }

  typeIndexAt(x: number, z: number): number {
    return this.inBounds(x, z) ? this.types[this.cellIndex(x, z)] : 0;
  }

  typeAt(x: number, z: number): TerrainTypeDef {
    return terrainTypeAt(this.typeIndexAt(x, z));
  }

  setType(x: number, z: number, index: number): void {
    if (this.inBounds(x, z)) this.types[this.cellIndex(x, z)] = index;
  }

  waterLevelAt(x: number, z: number): number {
    return this.inBounds(x, z) ? this.waterLevels[this.cellIndex(x, z)] : -Infinity;
  }

  setWaterLevel(x: number, z: number, level: number): void {
    if (this.inBounds(x, z)) this.waterLevels[this.cellIndex(x, z)] = level;
  }

  isWater(x: number, z: number): boolean {
    const level = this.waterLevelAt(x, z);
    return Number.isFinite(level) && level > this.cellHeight(x, z) + 0.01;
  }

  /** Highest corner minus lowest corner across the cell, as a percentage of cell width. */
  slopePercent(x: number, z: number): number {
    if (!this.inBounds(x, z)) return 0;
    const stride = this.sizePlus;
    const base = z * stride + x;
    const corners = [
      this.heights[base],
      this.heights[base + 1],
      this.heights[base + stride],
      this.heights[base + stride + 1],
    ];
    const min = Math.min(...corners);
    const max = Math.max(...corners);
    return ((max - min) / CELL_METERS) * 100;
  }

  occupantAt(x: number, z: number): Occupant | undefined {
    if (!this.inBounds(x, z)) return undefined;
    const index = this.cellIndex(x, z);
    return this.buildingCells.get(index) ?? this.occupancy.get(index);
  }

  occupantKeyAt(x: number, z: number): string | null {
    const occupant = this.occupantAt(x, z);
    if (!occupant) return this.roadCells.has(this.cellIndex(x, z)) ? 'road' : null;
    return `${occupant.kind}:${occupant.id}`;
  }

  blockersIn(cells: Array<{ x: number; z: number }>): string[] {
    const names = new Set<string>();
    for (const cell of cells) {
      const index = this.cellIndex(cell.x, cell.z);
      const occupant = this.buildingCells.get(index) ?? this.occupancy.get(index);
      if (occupant) names.add(occupant.nameKey);
      if (this.roadCells.has(index)) names.add('map.blocker.road');
    }
    return [...names];
  }

  isBlockedCell(x: number, z: number): boolean {
    const index = this.cellIndex(x, z);
    return Boolean(this.buildingCells.get(index) ?? this.occupancy.get(index)) || this.roadCells.has(index);
  }

  addRoadCell(x: number, z: number): void {
    if (this.inBounds(x, z)) {
      this.roadCells.add(this.cellIndex(x, z));
      this.invalidateLots();
      this.touch();
    }
  }

  removeRoadCell(x: number, z: number): void {
    if (this.inBounds(x, z)) {
      this.roadCells.delete(this.cellIndex(x, z));
      this.invalidateLots();
      this.touch();
    }
  }

  addBuildingCell(x: number, z: number, nameKey = 'map.blocker.building', id = 'building', isProtected = false): void {
    if (!this.inBounds(x, z)) return;
    this.buildingCells.set(this.cellIndex(x, z), { kind: 'building', nameKey, id, protected: isProtected });
    this.touch();
  }

  removeBuildingCell(x: number, z: number): void {
    if (!this.inBounds(x, z)) return;
    this.buildingCells.delete(this.cellIndex(x, z));
    this.touch();
  }

  /** The zone byte of a cell (0 = unzoned). */
  zoneValueAt(x: number, z: number): number {
    if (!this.inBounds(x, z)) return 0;
    return this.zones[this.cellIndex(x, z)];
  }

  setZoneValue(x: number, z: number, value: number): void {
    if (!this.inBounds(x, z)) return;
    const index = this.cellIndex(x, z);
    const next = value & 255;
    if (this.zones[index] === next) return;
    this.zones[index] = next;
    this.zoneRevisionCounter += 1;
    this.invalidateLots();
  }

  removeScenery(item: SceneryInstance): void {
    for (let dx = 0; dx < item.w; dx += 1) {
      for (let dz = 0; dz < item.d; dz += 1) {
        if (this.inBounds(item.x + dx, item.z + dz)) {
          this.occupancy.delete(this.cellIndex(item.x + dx, item.z + dz));
        }
      }
    }
    item.removed = true;
    this.markDirty(item.x, item.z, item.x + item.w - 1, item.z + item.d - 1);
    this.touch();
  }

  restoreScenery(item: SceneryInstance): void {
    item.removed = false;
    this.occupyScenery(item);
    this.markDirty(item.x, item.z, item.x + item.w - 1, item.z + item.d - 1);
    this.touch();
  }

  /** True when a water body of this level would touch an occupied cell. */
  waterWouldReach(level: number, cells: Array<{ x: number; z: number }>): string | null {
    const seen = new Set<number>();
    for (const cell of cells) {
      for (let dx = -2; dx <= 2; dx += 1) {
        for (let dz = -2; dz <= 2; dz += 1) {
          const x = cell.x + dx;
          const z = cell.z + dz;
          if (!this.inBounds(x, z)) continue;
          const index = this.cellIndex(x, z);
          if (seen.has(index)) continue;
          seen.add(index);
          const occupant = this.buildingCells.get(index) ?? this.occupancy.get(index);
          if (occupant && this.cellHeight(x, z) < level) return occupant.nameKey;
        }
      }
    }
    return null;
  }

  /** Cell indices of the connected water body under each start cell (no change made). */
  waterBodyCells(starts: Array<{ x: number; z: number }>): number[] {
    const out: number[] = [];
    const seen = new Set<number>();
    const stack: number[] = [];
    for (const start of starts) {
      if (this.inBounds(start.x, start.z) && this.isWater(start.x, start.z)) {
        stack.push(this.cellIndex(start.x, start.z));
      }
    }
    const size = this.size;
    while (stack.length > 0) {
      const index = stack.pop() as number;
      if (seen.has(index)) continue;
      seen.add(index);
      const x = index % size;
      const z = (index - x) / size;
      if (!this.isWater(x, z)) continue;
      out.push(index);
      if (x > 0) stack.push(index - 1);
      if (x < size - 1) stack.push(index + 1);
      if (z > 0) stack.push(index - size);
      if (z < size - 1) stack.push(index + size);
    }
    return out;
  }

  /** True when any of these cells lies on the map edge (sea, or a river that flows off the map). */
  touchesEdge(indices: number[]): boolean {
    const last = this.size - 1;
    for (const index of indices) {
      const x = index % this.size;
      const z = (index - x) / this.size;
      if (x === 0 || z === 0 || x === last || z === last) return true;
    }
    return false;
  }

  /**
   * The level new water on these cells must take so one connected body keeps
   * one level (terrain.md aspect 2 and 21). Water under or beside the cells
   * decides it; when that water already has several levels, water that reaches
   * the map edge (the sea, rivers) keeps its level, otherwise the lowest wins.
   * `mixed` = the joined water does not share one level yet and must be evened out.
   * Returns null when no water touches the cells.
   */
  waterJoin(cells: Array<{ x: number; z: number }>): { level: number; mixed: boolean } | null {
    const levels = new Set<number>();
    const starts: Array<{ x: number; z: number }> = [];
    const look = (x: number, z: number) => {
      if (!this.isWater(x, z)) return;
      levels.add(this.waterLevelAt(x, z));
      starts.push({ x, z });
    };
    for (const cell of cells) {
      look(cell.x, cell.z);
      look(cell.x - 1, cell.z);
      look(cell.x + 1, cell.z);
      look(cell.x, cell.z - 1);
      look(cell.x, cell.z + 1);
    }
    if (levels.size === 0) return null;
    // One level next to the cells: the body is already even, no need to walk it
    // (keeps the hover cheap beside a big sea).
    if (levels.size === 1) return { level: levels.values().next().value as number, mixed: false };
    const body = this.waterBodyCells(starts);
    let low = Infinity;
    let edgeLow = Infinity;
    const last = this.size - 1;
    for (const index of body) {
      const level = this.waterLevels[index];
      low = Math.min(low, level);
      const x = index % this.size;
      const z = (index - x) / this.size;
      if (x === 0 || z === 0 || x === last || z === last) edgeLow = Math.min(edgeLow, level);
    }
    return { level: Number.isFinite(edgeLow) ? edgeLow : low, mixed: true };
  }

  /** Remove the connected water body under a cell, returning the cells that changed. */
  removeWaterBodyAt(x: number, z: number): Array<{ x: number; z: number }> {
    const cells = this.waterBodyCells([{ x, z }]).map((index) => this.cellFromIndex(index));
    for (const cell of cells) this.waterLevels[this.cellIndex(cell.x, cell.z)] = -Infinity;
    this.markCellsDirty(cells);
    return cells;
  }

  /** A stable one-line description of occupants, used in blocked messages. */
  blockerSummary(cells: Array<{ x: number; z: number }>): string {
    const names = this.blockersIn(cells).map((name) => name.replace('map.blocker.', ''));
    return names.join(', ');
  }

  startMoney(): number | null {
    return startMoneyWithBonus(this.meta.mode, this.meta.startBonus ?? 0);
  }
}

export function startMoneyForMode(mode: ModeId): number | null {
  if (mode === 'sandbox') return null;
  // A scenario replaces its purse the moment it starts (`scenarios.ts → startScenario`); until
  // then it reads as a Classic city so nothing in the world builder has to know about scenarios.
  return mode === 'tough' ? balance.startMoney.tough : balance.startMoney.classic;
}

/** Start money plus the map's hard-map bonus (maps-new-city aspect 8). Sandbox is unlimited. */
export function startMoneyWithBonus(mode: ModeId, bonus: number): number | null {
  const base = startMoneyForMode(mode);
  if (base === null) return null;
  return Math.round(base * (1 + Math.max(0, bonus)));
}

export function cellKey(x: number, z: number): string {
  return keyOf(x, z);
}
