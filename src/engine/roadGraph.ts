/**
 * The road graph: nodes (points) and edges (stretches between two nodes).
 * It knows nothing about terrain or money, so curves, junctions, bridges and
 * tunnels (steps 2.2 to 2.4) only add fields and rules; they never reshape it.
 *
 * Positions are in metres on the map (0 .. areaMeters). `y` is the ground
 * height at the node when the road was built.
 */

export interface RoadNode {
  id: string;
  x: number;
  y: number;
  z: number;
}

/** How the road meets the ground: follow it, one constant grade, or one flat level (step C-2.2.4). */
export type RoadProfile = 'follow' | 'grade' | 'level';

/** What happens to the ground beside the road (art comes later; the choice is saved now). */
export type RoadSide = 'auto' | 'slope' | 'wall';

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  typeId: string;
  /** Control point for a curve (step 2.2). null = straight. */
  curve: { cx: number; cz: number } | null;
  /** Height profile of this edge (step C-2.2.4). */
  profile: RoadProfile;
  /**
   * Where the road runs, in metres above sea level: `[from, to]` for a constant-grade or level edge,
   * drawn straight between those two heights. Empty = the edge drapes on the ground (`follow`).
   * Bridges, viaducts and tunnels (step 2.4) may add more points.
   */
  levels: number[];
  surface: string;
  sideL: RoadSide;
  sideR: RoadSide;
  builtDay: number;
  /** Cell indices this edge claims. Not saved: rebuilt from the shape when a save loads. */
  cells: number[];
}

/** One undoable edit of the graph. Applying and reverting it are exact opposites. */
export interface RoadChange {
  addNodes: RoadNode[];
  removeNodes: RoadNode[];
  addEdges: RoadEdge[];
  removeEdges: RoadEdge[];
}

export type SavedRoadEdge = Omit<RoadEdge, 'cells'>;

export interface SavedRoadNetwork {
  nodes: RoadNode[];
  edges: SavedRoadEdge[];
  nextNode: number;
  nextEdge: number;
}

export interface CellHooks {
  /** A cell gained its first road. */
  claim: (index: number) => void;
  /** A cell lost its last road. */
  release: (index: number) => void;
}

export class RoadNetwork {
  readonly nodes = new Map<string, RoadNode>();
  readonly edges = new Map<string, RoadEdge>();
  private readonly owners = new Map<number, Set<string>>();
  private nextNode = 1;
  private nextEdge = 1;
  private versionCounter = 0;

  constructor(private readonly hooks: CellHooks = { claim: () => {}, release: () => {} }) {}

  /** Goes up on every change; the renderer rebuilds road meshes when it moves. */
  get version(): number {
    return this.versionCounter;
  }

  newNodeId(): string {
    const id = `n${this.nextNode}`;
    this.nextNode += 1;
    return id;
  }

  newEdgeId(): string {
    const id = `e${this.nextEdge}`;
    this.nextEdge += 1;
    return id;
  }

  /** Ids of the edges that claim this cell (empty when none). */
  edgesAtCell(index: number): string[] {
    return [...(this.owners.get(index) ?? [])];
  }

  /** Edges that start or end at a node. */
  edgesAtNode(nodeId: string): RoadEdge[] {
    const out: RoadEdge[] = [];
    for (const edge of this.edges.values()) if (edge.from === nodeId || edge.to === nodeId) out.push(edge);
    return out;
  }

  private claim(edge: RoadEdge): void {
    for (const index of edge.cells) {
      let set = this.owners.get(index);
      if (!set) {
        set = new Set();
        this.owners.set(index, set);
      }
      const first = set.size === 0;
      set.add(edge.id);
      if (first) this.hooks.claim(index);
    }
  }

  private release(edge: RoadEdge): void {
    for (const index of edge.cells) {
      const set = this.owners.get(index);
      if (!set) continue;
      set.delete(edge.id);
      if (set.size === 0) {
        this.owners.delete(index);
        this.hooks.release(index);
      }
    }
  }

  private addEdgeRaw(edge: RoadEdge): void {
    this.edges.set(edge.id, edge);
    this.claim(edge);
  }

  private removeEdgeRaw(edge: RoadEdge): void {
    this.release(edge);
    this.edges.delete(edge.id);
  }

  apply(change: RoadChange): void {
    for (const edge of change.removeEdges) this.removeEdgeRaw(edge);
    for (const node of change.removeNodes) this.nodes.delete(node.id);
    for (const node of change.addNodes) this.nodes.set(node.id, node);
    for (const edge of change.addEdges) this.addEdgeRaw(edge);
    this.versionCounter += 1;
  }

  revert(change: RoadChange): void {
    for (const edge of change.addEdges) this.removeEdgeRaw(edge);
    for (const node of change.addNodes) this.nodes.delete(node.id);
    for (const node of change.removeNodes) this.nodes.set(node.id, node);
    for (const edge of change.removeEdges) this.addEdgeRaw(edge);
    this.versionCounter += 1;
  }

  clear(): void {
    for (const edge of [...this.edges.values()]) this.removeEdgeRaw(edge);
    this.nodes.clear();
    this.nextNode = 1;
    this.nextEdge = 1;
    this.versionCounter += 1;
  }

  toSaved(): SavedRoadNetwork {
    return {
      nodes: [...this.nodes.values()].map((node) => ({ ...node })),
      edges: [...this.edges.values()].map(({ cells: _cells, ...rest }) => ({
        ...rest,
        curve: rest.curve ? { ...rest.curve } : null,
        levels: [...rest.levels],
      })),
      nextNode: this.nextNode,
      nextEdge: this.nextEdge,
    };
  }

  /** Replace the graph from a save. `cellsFor` re-derives the cells each edge claims. */
  restore(saved: SavedRoadNetwork, cellsFor: (edge: SavedRoadEdge, from: RoadNode, to: RoadNode) => number[]): void {
    this.clear();
    for (const node of saved.nodes) this.nodes.set(node.id, { ...node });
    for (const raw of saved.edges) {
      const from = this.nodes.get(raw.from);
      const to = this.nodes.get(raw.to);
      if (!from || !to) continue;
      this.addEdgeRaw({ ...raw, curve: raw.curve ? { ...raw.curve } : null, levels: [...raw.levels], cells: cellsFor(raw, from, to) });
    }
    this.nextNode = Math.max(saved.nextNode, this.nextNode);
    this.nextEdge = Math.max(saved.nextEdge, this.nextEdge);
    this.versionCounter += 1;
  }
}
