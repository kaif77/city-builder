export interface DemoTile {
  x: number;
  z: number;
  terrain: 'grass' | 'water';
  buildingId?: string;
  nameKey?: string;
  protected?: boolean;
  builtByPlayer?: boolean;
  height?: number;
  color?: number;
}

export interface BuildingSnapshot {
  buildingId: string;
  nameKey: string;
  protected: boolean;
  builtByPlayer: boolean;
  height: number;
  color: number;
}

const keyOf = (x: number, z: number) => `${x},${z}`;

/** A small demonstration map used by the Phase 0 tool shell. */
export class DemoWorld {
  readonly size: number;
  private readonly tiles = new Map<string, DemoTile>();
  private revisionCounter = 0;

  constructor(size = 24) {
    this.size = size;
    for (let x = 0; x < size; x += 1) {
      for (let z = 0; z < size; z += 1) {
        this.tiles.set(keyOf(x, z), { x, z, terrain: 'grass' });
      }
    }
    this.seed();
  }

  private seed(): void {
    const river = Math.floor(this.size * 0.72);
    for (let z = 0; z < this.size; z += 1) {
      const t = this.tile(river, z);
      if (t) t.terrain = 'water';
    }

    const buildings: Array<[number, number, BuildingSnapshot, string]> = [
      [6, 6, { buildingId: 'cottage', nameKey: 'demo.cottage', protected: false, builtByPlayer: true, height: 1.1, color: 0xd9a66b }, ''],
      [8, 6, { buildingId: 'cottage', nameKey: 'demo.cottage', protected: false, builtByPlayer: true, height: 1.1, color: 0xd9a66b }, ''],
      [6, 9, { buildingId: 'rowhouse', nameKey: 'demo.rowhouse', protected: true, builtByPlayer: false, height: 1.6, color: 0xc9785a }, ''],
      [11, 8, { buildingId: 'shop', nameKey: 'demo.shop', protected: false, builtByPlayer: true, height: 1.3, color: 0x7fb3c8 }, ''],
      [10, 12, { buildingId: 'workshop', nameKey: 'demo.workshop', protected: false, builtByPlayer: true, height: 1.8, color: 0x9a9f7a }, ''],
    ];
    for (const [x, z, data] of buildings) {
      this.setBuilding(x, z, data);
    }
  }

  get revision(): number {
    return this.revisionCounter;
  }

  inBounds(x: number, z: number): boolean {
    return Number.isInteger(x) && Number.isInteger(z) && x >= 0 && z >= 0 && x < this.size && z < this.size;
  }

  tile(x: number, z: number): DemoTile | undefined {
    return this.tiles.get(keyOf(x, z));
  }

  buildings(): DemoTile[] {
    const out: DemoTile[] = [];
    for (const tile of this.tiles.values()) {
      if (tile.buildingId) out.push(tile);
    }
    return out;
  }

  setBuilding(x: number, z: number, snapshot: BuildingSnapshot): void {
    const tile = this.tile(x, z);
    if (!tile) return;
    tile.buildingId = snapshot.buildingId;
    tile.nameKey = snapshot.nameKey;
    tile.protected = snapshot.protected;
    tile.builtByPlayer = snapshot.builtByPlayer;
    tile.height = snapshot.height;
    tile.color = snapshot.color;
    this.revisionCounter += 1;
  }

  removeBuilding(x: number, z: number): BuildingSnapshot | undefined {
    const tile = this.tile(x, z);
    if (!tile?.buildingId) return undefined;
    const snapshot: BuildingSnapshot = {
      buildingId: tile.buildingId,
      nameKey: tile.nameKey ?? '',
      protected: tile.protected ?? false,
      builtByPlayer: tile.builtByPlayer ?? false,
      height: tile.height ?? 1,
      color: tile.color ?? 0xcccccc,
    };
    delete tile.buildingId;
    delete tile.nameKey;
    delete tile.protected;
    delete tile.builtByPlayer;
    delete tile.height;
    delete tile.color;
    this.revisionCounter += 1;
    return snapshot;
  }
}
