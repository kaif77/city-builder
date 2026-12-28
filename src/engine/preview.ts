import { isRoundaboutTool, roundaboutHover, type RoundaboutHoverInfo } from './junctions';
import { roadTilesLinkToCity } from './cityLink';
import type { TerrainPreview } from './terrainTools';
import {
  isRoadTool,
  planRoadBulldoze,
  previewRoad,
  roadType,
  ROAD_RULES,
  type RoadProfile,
  type RoadShape,
  type RoadSide,
} from './roads';
import { isTerrainTool, previewTerrain } from './terrainTools';
import { buildingById } from './buildings';
import {
  PLACE_TOOL,
  placeCardOf,
  planPlacement,
  planMove,
  planStretch,
  stretchTarget,
  type PlacementPlan,
  type StretchPlan,
} from './placed';
import type { LotEdge } from './lots';
import {
  POWER_LINE_TOOL,
  POWER_PLACE_TOOL,
  planPowerLine,
  planUtilityPlacement,
  type LinePlan,
  type UtilityPlan,
} from './utilities';
import { planZoneBrush } from './rebuild';
import { DEZONE_TOOL, isZoneTool, type ZoneBrush } from './zones';
import { heritageAt } from './heritage';
import { brushCells, DISTRICT_TOOL, planDistrictStroke } from './districts';
import {
  SERVICE_INSPECT_TOOL,
  SERVICE_PLACE_TOOL,
  planServicePlacement,
  serviceAtCell,
  serviceCard,
  type ServicePlan,
} from './services';
import { PARK_AREA_TOOL, planParkArea } from './parks';
import { DECOR_TOOL, planDecorPlacement } from './decor';
import { bulldozeTarget, planBulldozeBox, type BulldozeTarget } from './bulldoze';
import {
  SURFACE_TOOL,
  planSurface,
  surfaceMaterialByNumber,
  surfaceStrokeCells,
  type SurfaceTool,
} from './surfaces';
import { snapService, snapUtility } from './placeSnap';
import { placeArea, type PlaceArea } from './placeArea';
import { LANDMARK_TOOL, planLandmark } from './landmarks';
import { BUS_STOP_TOOL, LINE_PICK_TOOL, planStop, stopNear, stopTile } from './transit';
import {
  TRAFFIC_CONTROL_TOOL,
  armsOf,
  junctionAtCell,
  nodeCell,
  planControl,
  controlsAt,
  type ControlType,
} from './trafficControl';
import { DISASTER_TOOL, REBUILD_RUIN_TOOL, disasterPlan, ruinAt, type DisasterKind } from './disasters';
import type { ModeId, TerrainWorld, TileCoord } from './world';

export type { TileCoord } from './world';

export interface PreviewOptions {
  brushKey?: string;
  strength?: number;
  soft?: boolean;
  width?: number;
  dragStart?: TileCoord | null;
  money?: number | null;
  mode?: ModeId;
  residents?: number;
  targetHeight?: number | null;
  /** Road tool: which road type is picked, and the game day (for the build date). */
  roadType?: string;
  roadShape?: RoadShape;
  /** Shift held while drawing a road: one straight line at a 15° step. */
  snapAngle?: boolean;
  /** Arc shape: the point already picked on the curve. */
  arcMid?: TileCoord | null;
  /** Curve (pencil) shape: the trail of tiles under the pointer since the press. */
  trail?: TileCoord[] | null;
  /** The roundabout tool: the chosen size and island (F-2.3). */
  roundaboutSize?: string;
  roundaboutIsland?: string;
  /** The place tool: the card being placed, where the drag began, and the floors picked (P-3.5). */
  cardId?: string;
  placeStart?: TileCoord | null;
  /** The look picked on the panel, and the front the player turned (P-3.5 step 3). */
  variant?: number;
  front?: LotEdge | null;
  /** Set while the press began on one of the player's placed buildings: that building is stretched. */
  stretchBuildingId?: string | null;
  /** The Move button's two stages (P-3.5 step 4): pick a building up, then put it down. */
  moveStage?: 'off' | 'pick' | 'place';
  moveBuildingId?: string | null;
  floors?: number;
  /** The Utilities panel: which card is picked, and where a power-line drag began. */
  utilityCardId?: string;
  /** The Services panel: which card is picked. */
  serviceCardId?: string;
  /** The parks generator's first cell, while the area is being dragged. */
  parkStart?: TileCoord | null;
  lineStart?: TileCoord | null;
  /** The zone brush: the byte the picked type and density store (P-3.1). */
  zoneValue?: number;
  /** Which zone brush is active (P-3.2): rectangle, whole block, or freehand line. */
  zoneBrush?: ZoneBrush;
  /** The district brush (Phase 13): the square size and the district it paints (0 clears). */
  districtBrush?: number;
  districtId?: number;
  /** The freehand trail so far, so the hover shows the line being dragged. */
  zoneTiles?: TileCoord[];
  /** The disasters panel: which disaster is picked, and a tornado's trail so far (Phase 10). */
  disasterKind?: DisasterKind;
  disasterPath?: TileCoord[] | null;
  /** The traffic-control tool: what would be put on the arm (P-11.3). */
  controlType?: ControlType;
  /** Decoration (Phase 13B): the picked yard card. */
  decorCardId?: string;
  /** Surfaces (Phase 13B): the material, the tool and the stroke the pointer is drawing. */
  surfaceMaterialId?: string;
  surfaceTool?: SurfaceTool;
  /** Which of the material's three colours is picked. */
  surfaceStart?: TileCoord | null;
  surfaceTrail?: TileCoord[] | null;
  /** Landmarks (Phase 13B): the picked landmark card. */
  landmarkCardId?: string;
  /** Height profile, its level offset, the steep override and the side treatment (C-2.2.4). */
  profile?: RoadProfile;
  levelOffset?: number;
  steepOverride?: boolean;
  side?: RoadSide;
  day?: number;
}

export interface RoadPreviewInfo {
  typeId: string;
  lengthMeters: number;
  gradePercent: number;
  cost: number;
  /** True while a drag is in progress (the ghost road), false for the hover square. */
  dragging: boolean;
  /** Trees cut down for this road (their price is in `cost`). */
  treesCleared: number;
  /** True when the drag only covers road that already exists: neutral grey, nothing built. */
  noop: boolean;
  existingTypeId?: string;
  /** Length of each leg in metres for an L-shape drag. */
  legLengths?: number[];
  /** Arc or rounded corner: the turn in degrees and the tightest radius in metres. */
  turnDegrees?: number;
  radius?: number;
  /** How many tiles the road claims, for the pill. */
  tileCount?: number;
  /** Height profile and side treatment chosen for the drag (C-2.2.4). */
  profile?: RoadProfile;
  side?: RoadSide;
  cutMeters?: number;
  fillMeters?: number;
  /** Level profile: the flat height the road is pinned to (metres above sea level). */
  levelMeters?: number;
  /** The structure this drag builds (C-2.4), with a bridge's deck and water span. */
  structure?: 'bridge' | 'viaduct' | 'tunnel';
  deckMeters?: number;
  structureSpanMeters?: number;
  bridgeStyle?: string;
  /**
   * True when this road would not join the city's linked network (C-2.6): a warning only, the road
   * still builds, and the pill clears as soon as the road joins.
   */
  notLinked?: boolean;
  /** An end that stops just short of another road, and the empty tiles left to it. */
  /** The road stops over open water, joined to nothing there. */
  endsInWater?: boolean;
  looseEnd?: { tile: TileCoord; gap: number } | null;
}

export interface PreviewResult {
  /** What it would serve and smoke over, drawn on the map while hovering. */
  area?: PlaceArea | null;
  tool: string;
  tiles: TileCoord[];
  allowed: boolean;
  reasonKey: string | null;
  reasonVars?: Record<string, string | number>;
  /** Road drags only: when set, just these tiles are red/hatched and the rest of `tiles` stay neutral. */
  badTiles?: TileCoord[];
  targetNameKey?: string;
  /** True on the spot something was just built: nothing is drawn until the pointer moves on. */
  quiet?: boolean;
  warningKey?: string;
  warningVars?: Record<string, string | number>;
  /** Full terrain detail (cost, height change, brush) when a terrain tool is armed. */
  terrain?: TerrainPreview;
  /** Cost, length and grade when the road tool is armed. */
  road?: RoadPreviewInfo;
  /** A decor card's hover: what one click would place, and what it costs. */
  decor?: { cardId: string; nameKey: string; price: number; x: number; z: number };
  /** A surface stroke: the material, the tool, how many cells it would paint and the price. */
  surface?: {
    material: number;
    nameKey: string;
    colourIndex: number;
    tool: SurfaceTool;
    cells: number;
    price: number;
  };
  /** A landmark card's hover: its footprint, name and price. */
  landmark?: { cardId: string; nameKey: string; w: number; d: number; price: number };
  /** What a bulldoze click or box would remove and give back when the pointer is over a road. */
  bulldoze?: {
    typeId: string | null;
    value: number;
    refund: number;
    /** Road tiles in the box that will lose their road (1 for a click). */
    tileCount: number;
    /** A roundabout's own price, part of `refund` (C-2.5). */
    roundaboutRefund: number;
    /** True when this bulldoze takes a roundabout away, not only road tiles. */
    roundaboutRemoved: boolean;
  };
  /** What a bulldoze click would remove when it is not a road (`bulldoze-undo.md` §2). */
  removal?: BulldozeTarget;
  /** The junction under the roundabout tool, and what the plan there would do. */
  junction?: RoundaboutHoverInfo;
  /** Place tool: the building the outline would put down, its size, price and people. */
  place?: {
    cardId: string;
    nameKey: string;
    w: number;
    d: number;
    floors: number;
    variant: number;
    /** The side the door will face (a stretched building keeps its own). */
    front: LotEdge;
    capacity: number;
    measure: 'residents' | 'jobs';
    price: number;
    /** Stretching an existing placed building: the money difference (positive = to pay). */
    stretching?: boolean;
    delta?: number;
    atLimit: boolean;
    /** The plan itself, so the screen commits exactly what the pill promised. */
    plan: PlacementPlan | StretchPlan;
  };
  /** Move tool: picking a building up, or where it would go down. */
  move?: {
    stage: 'pick' | 'place';
    nameKey: string;
    w: number;
    d: number;
    fee: number;
    delta: number;
    atLimit: boolean;
    plan?: StretchPlan;
  };
  /** Utilities panel: what a plant click would put down. */
  utility?: {
    cardId: string;
    nameKey: string;
    price: number;
    w: number;
    d: number;
    plan: UtilityPlan;
  };
  /** Inspect tool (P-6.3): the service building under the pointer, if any. */
  inspect?: {
    id: string;
    nameKey: string;
  };
  /** The parks generator: how many parks the drawn area would build, and their price. */
  parksArea?: {
    blocks: number;
    price: number;
    free: boolean;
  };
  /** Services panel: what a school, clinic, station, cemetery or park click would put down. */
  service?: {
    cardId: string;
    nameKey: string;
    price: number;
    w: number;
    d: number;
    capacity: number;
    reachMeters: number;
    plan: ServicePlan;
  };
  /** Utilities panel: what a power-line drag would build. */
  line?: {
    cells: number;
    price: number;
    existing: number;
    plan: LinePlan;
  };
  /** The disasters panel: what the click would do and how many buildings it would touch. */
  disaster?: {
    kind: string;
    radiusMeters: number;
    affected: number;
  };
  /** The traffic-control tool: the junction under the pointer and its arms. */
  control?: {
    nodeId: string;
    arms: number;
    controls: number;
  };
  /** The bus-stop tool: the stop's price and whether it may stand here. */
  busStop?: {
    price: number;
    mode: 'bus';
  };
  /** District brush (Phase 13): which district the hover would paint and how many tiles. */
  district?: {
    id: number;
    cells: number;
    already: number;
    brushSize: number;
  };
  /** A bulldozer box with buildings in it: what goes, who moves out, what comes back. */
  bulldozeBox?: { items: number; people: number; refund: number; kept: number; roadTiles: number };
  /** Zone brush: what the stroke would paint or clear. */
  zone?: {
    deleting: boolean;
    brush: ZoneBrush;
    value: number;
    /** Cells that will really change (occupied cells are skipped). */
    cells: number;
    skipped: number;
    /** Every cell already carries this zone: nothing would change. */
    already: boolean;
    /** Tiles left out: too far from a road, too steep or wet. */
    leftOut: number;
    /** Homes that will be rebuilt as the new density, the people who move out, and the room before and after. */
    rebuild: { homes: number; people: number; before: number; after: number } | null;
    /** Homes that already hold as many as the new kind and stay. */
    kept: number;
    /** Buildings that stay standing on the changed ground. */
    standing: number;
    cost: number;
  };
}

/** The hover preview of any tool, with the area a new building would reach (`placeArea.ts`). */
export function previewForTool(...args: Parameters<typeof resultForTool>): PreviewResult {
  const result = resultForTool(...args);
  const area = placeArea(args[2], result);
  return area ? { ...result, area } : result;
}

/**
 * Pure placement-preview rule. Every tool asks this before a click, so the
 * tile-snapped footprint is green when allowed and red (with a reason) when not.
 */
function resultForTool(
  tool: string,
  tile: TileCoord | null,
  world: TerrainWorld,
  options: PreviewOptions = {},
): PreviewResult {
  if (isTerrainTool(tool)) {
    const terrain = previewTerrain(world, tool, tile, {
      brushKey: options.brushKey ?? 'M',
      strength: options.strength ?? 50,
      soft: options.soft ?? true,
      width: options.width,
      dragStart: options.dragStart ?? null,
      money: options.money ?? (world.treasury ?? 0),
      mode: options.mode ?? world.meta.mode,
      residents: options.residents ?? world.population,
      targetHeight: options.targetHeight,
    });
    return {
      tool,
      tiles: terrain.tiles,
      allowed: terrain.allowed,
      reasonKey: terrain.reasonKey,
      reasonVars: terrain.reasonVars,
      warningKey: terrain.warningKey,
      warningVars: terrain.warningVars,
      terrain,
    };
  }

  if (isRoadTool(tool)) {
    const result = previewRoad(world, options.roadType ?? ROAD_RULES.defaultType, tile, {
      money: options.money ?? world.treasury,
      mode: options.mode ?? world.meta.mode,
      residents: options.residents ?? world.population,
      day: options.day ?? 1,
      dragStart: options.dragStart ?? null,
      shape: options.roadShape,
      snapAngle: options.snapAngle,
      arcMid: options.arcMid,
      trail: options.trail ?? null,
      profile: options.profile,
      levelOffset: options.levelOffset,
      steepOverride: options.steepOverride,
      side: options.side,
    });
    // C-2.6: a road that would not join the city's linked network says so in the pill, and still
    // builds. Read from the live graph each time, so joining it makes the warning go. Before the
    // drag starts the shape is unknown, so a linked road within one cell counts: a road started
    // there snaps into it as soon as it is drawn (owner play-test, 2026-11-16).
    if (result.allowed && result.road) {
      result.road.notLinked = !roadTilesLinkToCity(world, result.tiles, result.road.dragging ? 0 : 1);
    }
    return result;
  }

  if (isRoundaboutTool(tool)) {
    const tiles = tile ? [{ x: tile.x, z: tile.z }] : [];
    if (!tile) return { tool, tiles, allowed: false, reasonKey: 'msg.place.offMap' };
    const hover = roundaboutHover(world, tile, options.roundaboutSize ?? 'small', options.roundaboutIsland ?? 'grass', {
      money: options.money ?? world.treasury,
      mode: options.mode ?? world.meta.mode,
      residents: options.residents ?? world.population,
      day: options.day ?? 1,
    });
    return {
      tool,
      tiles: hover.tiles,
      allowed: hover.allowed,
      reasonKey: hover.reasonKey,
      reasonVars: hover.reasonVars,
      badTiles: hover.badTiles,
      junction: hover.info ?? undefined,
    };
  }

  // Phase 11: the bus-stop tool (P-11.4) and the new-line stop picker. Both stand on road cells.
  if (tool === BUS_STOP_TOOL) {
    const at = tile ? stopTile(world, tile) : null;
    const plan = planStop(world, at, {
      money: options.money === undefined ? world.treasury : options.money,
      mode: options.mode ?? world.meta.mode,
      residents: options.residents ?? world.population,
    });
    return {
      tool,
      tiles: at ? [{ x: at.x, z: at.z }] : [],
      allowed: plan.allowed,
      reasonKey: plan.reasonKey ?? null,
      reasonVars: plan.reasonVars,
      busStop: { price: plan.cost, mode: 'bus' },
    };
  }

  if (tool === LINE_PICK_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const stop = stopNear(world, tile);
    return {
      tool,
      tiles: [stop ? world.cellFromIndex(stop.cell) : { x: tile.x, z: tile.z }],
      allowed: Boolean(stop),
      reasonKey: stop ? null : 'msg.transit.needsStop',
    };
  }

  // Phase 11: traffic control is placed on a junction, one arm at a time (P-11.3).
  if (tool === TRAFFIC_CONTROL_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const cell = world.cellIndex(tile.x, tile.z);
    const nodeId = junctionAtCell(world, cell);
    const junctionTile = nodeId ? nodeCell(world, nodeId) : null;
    const tiles = junctionTile !== null ? [world.cellFromIndex(junctionTile)] : [{ x: tile.x, z: tile.z }];
    if (!nodeId) return { tool, tiles, allowed: false, reasonKey: 'msg.control.needsJunction' };
    const control = options.controlType ?? 'signal';
    const arms = armsOf(world, nodeId);
    const controlOptions = {
      money: options.money === undefined ? world.treasury : options.money,
      mode: options.mode ?? world.meta.mode,
      residents: options.residents ?? world.population,
    };
    const plans = arms.map((arm) => planControl(world, nodeId, arm.id, control, controlOptions));
    const first = plans.find((plan) => plan.allowed) ?? plans[0];
    return {
      tool,
      tiles,
      allowed: plans.some((plan) => plan.allowed),
      reasonKey: plans.some((plan) => plan.allowed) ? null : (first?.reasonKey ?? 'msg.control.needsJunction'),
      reasonVars: first?.reasonVars,
      control: { nodeId, arms: arms.length, controls: controlsAt(world, nodeId).length },
    };
  }

  // Phase 10: the one-ruin rebuild is a map click, so its hover is the ruin's own footprint.
  if (tool === REBUILD_RUIN_TOOL) {
    const found = tile ? ruinAt(world, tile) : null;
    const tiles = found
      ? [
          { x: found.ruin.x0, z: found.ruin.z0 },
          { x: found.ruin.x1, z: found.ruin.z1 },
        ]
      : tile
        ? [{ x: tile.x, z: tile.z }]
        : [];
    return {
      tool,
      tiles,
      allowed: Boolean(found),
      reasonKey: tile ? (found ? null : 'msg.disasters.noRuins') : 'msg.place.offMap',
    };
  }

  // Phase 10: a disaster's footprint is its own shape — a circle's outline, a path or one building.
  if (tool === DISASTER_TOOL) {
    const plan = disasterPlan(world, options.disasterKind ?? 'fire', tile, options.disasterPath ?? []);
    return {
      tool,
      tiles: plan.tiles,
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      targetNameKey: plan.nameKey,
      disaster: { kind: options.disasterKind ?? 'fire', radiusMeters: plan.radiusMeters, affected: plan.affected },
    };
  }

  if (tool === PLACE_TOOL) {
    const moveStage = options.moveStage ?? 'off';
    if (moveStage === 'pick') {
      const target = tile ? stretchTarget(world, tile) : null;
      return {
        tool,
        tiles: tile ? [{ x: tile.x, z: tile.z }] : [],
        allowed: Boolean(target),
        reasonKey: tile ? (target ? null : 'msg.place.movePickBad') : 'msg.place.offMap',
        move: {
          stage: 'pick',
          nameKey: target?.nameKey ?? 'place.move',
          w: target ? target.x1 - target.x0 + 1 : 0,
          d: target ? target.z1 - target.z0 + 1 : 0,
          fee: 0,
          delta: 0,
          atLimit: false,
        },
      };
    }
    if (moveStage === 'place' && options.moveBuildingId) {
      const building = buildingById(world, options.moveBuildingId);
      const plan = building ? planMove(world, building, tile ?? { x: building.x0, z: building.z0 }, {
        mode: options.mode ?? world.meta.mode,
        money: options.money === undefined ? world.treasury : options.money,
        residents: options.residents ?? world.population,
      }) : null;
      if (building && plan) {
        return {
          tool,
          tiles: plan.tiles,
          allowed: plan.allowed,
          reasonKey: plan.reasonKey,
          reasonVars: plan.reasonVars,
          warningKey: plan.warningKey,
          move: {
            stage: 'place',
            nameKey: plan.card.nameKey,
            w: plan.w,
            d: plan.d,
            fee: plan.fee,
            delta: plan.delta,
            atLimit: plan.atLimit,
            plan,
          },
        };
      }
    }
    const card = placeCardOf(options.cardId);
    if (!card) return { tool, tiles: tile ? [{ x: tile.x, z: tile.z }] : [], allowed: false, reasonKey: 'msg.place.noCard' };
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const placeOptions = {
      mode: options.mode ?? world.meta.mode,
      money: options.money === undefined ? world.treasury : options.money,
      residents: options.residents ?? world.population,
      variant: options.variant,
      front: options.front,
    };
    // A press that began on one of the player's placed buildings stretches it (P-3.5 step 3).
    if (options.stretchBuildingId) {
      const building = buildingById(world, options.stretchBuildingId);
      const stretch = building ? planStretch(world, building, options.placeStart ?? tile, tile, placeOptions) : null;
      if (building && stretch) {
        return {
          tool,
          tiles: stretch.tiles,
          allowed: stretch.allowed,
          reasonKey: stretch.reasonKey,
          reasonVars: stretch.reasonVars,
          warningKey: stretch.warningKey,
          place: {
            cardId: stretch.card.id,
            nameKey: stretch.card.nameKey,
            w: stretch.w,
            d: stretch.d,
            floors: stretch.floors,
            variant: building.variant,
            front: building.front ?? 'S',
            capacity: stretch.capacity,
            measure: card.typeId === 'homes' ? 'residents' : 'jobs',
            price: stretch.price,
            stretching: true,
            delta: stretch.delta,
            atLimit: stretch.atLimit,
            plan: stretch,
          },
        };
      }
    }
    const plan = planPlacement(world, card, options.placeStart ?? tile, tile, options.floors ?? card.floors.default, placeOptions);
    return {
      tool,
      tiles: plan.tiles,
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      warningKey: plan.warningKey,
      warningVars: plan.warningVars,
      place: {
        cardId: card.id,
        nameKey: card.nameKey,
        w: plan.w,
        d: plan.d,
        floors: plan.floors,
        variant: plan.variant,
        front: plan.front,
        capacity: plan.capacity,
        measure: card.typeId === 'homes' ? 'residents' : 'jobs',
        price: plan.price,
        atLimit: plan.atLimit,
        plan,
      },
    };
  }

  if (tool === SERVICE_INSPECT_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const record = serviceAtCell(world, tile);
    if (!record) return { tool, tiles: [tile], allowed: false, reasonKey: 'msg.services.inspectNone' };
    return {
      tool,
      tiles: [],
      allowed: true,
      reasonKey: null,
      inspect: { id: record.id, nameKey: serviceCard(record.cardId)?.nameKey ?? 'bar.services' },
    };
  }

  if (tool === PARK_AREA_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const plan = planParkArea(world, options.parkStart ?? tile, tile, {
      mode: options.mode ?? world.meta.mode,
      money: options.money === undefined ? world.treasury : options.money,
    });
    return {
      tool,
      tiles: plan.tiles,
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      parksArea: { blocks: plan.blocks.length, price: plan.price, free: plan.free },
    };
  }

  if (tool === SERVICE_PLACE_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const rules = {
      mode: options.mode ?? world.meta.mode,
      money: options.money === undefined ? world.treasury : options.money,
      residents: options.residents ?? world.population,
      day: options.day ?? 1,
    };
    const plan = planServicePlacement(world, options.serviceCardId, options.serviceCardId ? snapService(world, options.serviceCardId, tile, rules) : tile, rules);
    if (!plan) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.noCard' };
    return {
      tool,
      tiles: plan.tiles,
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      warningKey: plan.warningKey,
      service: {
        cardId: plan.card.id,
        nameKey: plan.card.nameKey,
        price: plan.price,
        w: plan.card.w,
        d: plan.card.d,
        capacity: plan.card.capacity,
        reachMeters: plan.card.reachMeters,
        plan,
      },
    };
  }

  if (tool === POWER_PLACE_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const cardId = options.utilityCardId;
    if (!cardId) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.noCard' };
    const rules = {
      mode: options.mode ?? world.meta.mode,
      money: options.money === undefined ? world.treasury : options.money,
      residents: options.residents ?? world.population,
      day: options.day ?? 1,
    };
    const plan = planUtilityPlacement(world, cardId, snapUtility(world, cardId, tile, rules), rules);
    if (!plan) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.noCard' };
    return {
      tool,
      tiles: plan.tiles,
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      warningKey: plan.warningKey,
      utility: {
        cardId: plan.card.id,
        nameKey: plan.card.nameKey,
        price: plan.price,
        w: plan.card.w,
        d: plan.card.d,
        plan,
      },
    };
  }

  if (tool === POWER_LINE_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const start = options.lineStart ?? tile;
    const plan = planPowerLine(world, start, tile, {
      mode: options.mode ?? world.meta.mode,
      money: options.money === undefined ? world.treasury : options.money,
    });
    return {
      tool,
      tiles: plan.cells,
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      line: { cells: plan.cells.length, price: plan.price, existing: plan.existing, plan },
    };
  }

  // The district brush paints a square of cells with a district's number (Phase 13, P-13.2).
  if (tool === DISTRICT_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const size = Math.max(1, options.districtBrush ?? 1);
    const id = options.districtId ?? 0;
    const plan = planDistrictStroke(world, brushCells(tile.x, tile.z, size), id);
    return {
      tool,
      tiles: plan.cells.length > 0 ? plan.cells : brushCells(tile.x, tile.z, size).filter((cell) => world.inBounds(cell.x, cell.z)),
      allowed: plan.allowed,
      reasonKey: plan.reasonKey ?? null,
      district: { id, cells: plan.cells.length, already: plan.already, brushSize: size },
    };
  }

  // Decoration (Phase 13B): a prop snaps to the tile under the pointer, one per cell.
  if (tool === DECOR_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const plan = planDecorPlacement(world, options.decorCardId ?? '', tile, {
      mode: options.mode ?? world.meta.mode,
      money: options.money === undefined ? world.treasury : options.money,
    });
    if (!plan) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.noCard' };
    return {
      tool,
      tiles: [{ x: plan.x, z: plan.z }],
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      decor: { cardId: plan.card.id, nameKey: plan.card.nameKey, price: plan.price, x: plan.x, z: plan.z },
    };
  }

  // Surfaces (Phase 13B): the brush, rectangle and fill tools share one plan.
  if (tool === SURFACE_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const materialId = options.surfaceMaterialId ?? '';
    const paintTool = options.surfaceTool ?? 'brush';
    const start = options.surfaceStart ?? tile;
    const cells = surfaceStrokeCells(world, paintTool, start, tile, options.surfaceTrail ?? []);
    const plan = planSurface(world, cells, materialId, { mode: options.mode ?? world.meta.mode });
    const def = surfaceMaterialByNumber(plan.material)?.material;
    return {
      tool,
      tiles:
        plan.cells.length > 0
          ? plan.cells
          : cells.filter((cell) => world.inBounds(cell.x, cell.z)),
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      surface: {
        material: plan.material,
        nameKey: def?.nameKey ?? 'surface.unknown',
        colourIndex: plan.colourIndex,
        tool: paintTool,
        cells: plan.cells.length,
        price: plan.price,
      },
    };
  }

  // Landmarks (Phase 13B): the card's footprint, anchored at its top-left cell.
  if (tool === LANDMARK_TOOL) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const plan = planLandmark(world, options.landmarkCardId ?? '', tile, {
      mode: options.mode ?? world.meta.mode,
      money: options.money === undefined ? world.treasury : options.money,
      residents: options.residents ?? world.population,
    });
    if (!plan) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.noCard' };
    return {
      tool,
      tiles: plan.tiles.filter((cell) => world.inBounds(cell.x, cell.z)),
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      landmark: {
        cardId: plan.card.id,
        nameKey: plan.card.nameKey,
        w: plan.card.w,
        d: plan.card.d,
        price: plan.price,
      },
    };
  }

  if (isZoneTool(tool)) {
    if (!tile) return { tool, tiles: [], allowed: false, reasonKey: 'msg.place.offMap' };
    const kind = tool === DEZONE_TOOL ? 'dezone' : 'zone';
    const value = options.zoneValue ?? 0;
    const rules = { mode: options.mode ?? world.meta.mode, residents: options.residents ?? world.population };
    const brush = options.zoneBrush ?? 'rect';
    const plan = planZoneBrush(world, kind, { brush, start: options.dragStart ?? tile, end: tile, trail: options.zoneTiles ?? [tile] }, value, rules);
    const { homes } = plan;
    return {
      tool,
      // Only what will really be painted lights up, so the player sees which corner is left out.
      tiles: plan.cells.length > 0 ? plan.cells : plan.tiles,
      allowed: plan.allowed,
      reasonKey: plan.reasonKey,
      reasonVars: plan.reasonVars,
      zone: {
        deleting: plan.tool === 'dezone',
        brush: plan.brush,
        value: plan.value,
        cells: plan.cells.length,
        skipped: plan.skipped,
        already: plan.cells.length === 0 && plan.already > 0 && plan.allowed && homes.mark.length === 0,
        leftOut: plan.leftOut ?? 0,
        rebuild: homes.mark.length > 0 ? { homes: homes.mark.length, people: homes.people, before: homes.roomBefore, after: homes.roomAfter } : null,
        kept: homes.keep.length,
        standing: plan.standing,
        cost: plan.cost,
      },
    };
  }

  const tiles = tile ? [{ x: tile.x, z: tile.z }] : [];
  if (!tile) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.offMap' };
  }

  if (!world.inBounds(tile.x, tile.z)) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.outOfBounds' };
  }

  const occupant = world.occupantAt(tile.x, tile.z);

  if (tool === 'bulldoze') {
    // During a drag the rule is the box, not the tile: one plan, one price, one undo (C-2.5).
    if (options.dragStart) {
      const start = options.dragStart;
      const box = planBulldozeBox(
        world,
        { minX: start.x, maxX: tile.x, minZ: start.z, maxZ: tile.z },
        { day: options.day ?? 0, mode: options.mode ?? 'classic' },
      );
      if (box.targets.length > 0) {
        return {
          tool,
          tiles: box.tiles,
          allowed: true,
          reasonKey: null,
          bulldozeBox: { items: box.targets.length, people: box.people, refund: box.refund, kept: box.kept, roadTiles: box.roads.tileCount },
        };
      }
      const plan = box.roads;
      if (!box.allowed) return { tool, tiles: box.tiles, allowed: false, reasonKey: box.reasonKey, reasonVars: box.reasonVars };
      const type = plan.typeId ? roadType(plan.typeId) : undefined;
      return {
        tool,
        tiles: plan.tiles,
        allowed: plan.allowed,
        reasonKey: plan.reasonKey,
        reasonVars: plan.reasonVars,
        targetNameKey: type?.nameKey,
        // A refused box shows its reason, not a total: nothing would be removed.
        bulldoze: plan.allowed
          ? {
              typeId: plan.typeId,
              value: plan.value,
              refund: plan.refund,
              tileCount: plan.tileCount,
              roundaboutRefund: plan.roundaboutRefund,
              roundaboutRemoved: plan.roundaboutRemoved,
            }
          : undefined,
      };
    }
    if (!occupant) {
      const index = world.cellIndex(tile.x, tile.z);
      if (world.roadCells.has(index)) {
        const plan = planRoadBulldoze(world, tile, { day: options.day ?? 0, mode: options.mode ?? 'classic' });
        const type = plan.typeId ? roadType(plan.typeId) : undefined;
        return {
          tool,
          tiles,
          allowed: plan.allowed,
          reasonKey: plan.reasonKey,
          targetNameKey: type?.nameKey,
          bulldoze: {
            typeId: plan.typeId,
            value: plan.value,
            refund: plan.refund,
            tileCount: plan.tileCount,
            roundaboutRefund: plan.roundaboutRefund,
            roundaboutRemoved: plan.roundaboutRemoved,
          },
        };
      }
    }
    const target = bulldozeTarget(world, tile, options.day ?? 0);
    if (!target) {
      if (!occupant) return { tool, tiles, allowed: false, reasonKey: 'msg.bulldoze.nothing' };
    }
    // A building inside a heritage district is protected too (Phase 13, `districts.md` §4).
    if (occupant && (occupant.protected || (occupant.kind === 'building' && heritageAt(world, tile.x, tile.z)))) {
      return {
        tool,
        tiles: target?.tiles ?? tiles,
        allowed: false,
        reasonKey: 'msg.place.protected',
        reasonVars: { name: occupant.nameKey },
        targetNameKey: occupant.nameKey,
      };
    }
    // A cell taken by something with no record of its own still says what is there.
    if (!target) return { tool, tiles, allowed: true, reasonKey: null, targetNameKey: occupant?.nameKey };
    return { tool, tiles: target.tiles, allowed: true, reasonKey: null, targetNameKey: target.nameKey, removal: target };
  }

  // All other build tools share the same shell rules in Phase 1.
  if (world.isWater(tile.x, tile.z)) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.water' };
  }
  if (occupant) {
    return {
      tool,
      tiles,
      allowed: false,
      reasonKey: 'msg.place.blocked',
      reasonVars: { name: occupant.nameKey },
      targetNameKey: occupant.nameKey,
    };
  }
  if (world.roadCells.has(world.cellIndex(tile.x, tile.z))) {
    return { tool, tiles, allowed: false, reasonKey: 'msg.place.blocked', reasonVars: { name: 'map.blocker.road' } };
  }
  return { tool, tiles, allowed: true, reasonKey: null };
}
