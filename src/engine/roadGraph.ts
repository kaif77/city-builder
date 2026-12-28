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

/** A structure on an edge (step C-2.4). Piers and portals are derived, never saved. */
export type RoadStructure = 'bridge' | 'viaduct' | 'tunnel';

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
  /** Bridge, viaduct or tunnel (step C-2.4); null = a road on the ground. Older saves have no field. */
  structure?: RoadStructure | null;
  surface: string;
  sideL: RoadSide;
  sideR: RoadSide;
  builtDay: number;
  /** Cell indices this edge claims. Not saved: rebuilt from the shape when a save loads. */
  cells: number[];
}

/**
 * A junction record for a node. A node with 3 or more arms is an auto junction on its own, so only
 * the non-default kind is saved (a roundabout; the spec's `kind: "auto"` rows are implied by the
 * arm count). Traffic control (signals, signs) arrives with a later step and fills `controls`.
 */
export interface RoadJunction {
  nodeId: string;
  kind: 'roundabout';
  /** Roundabout size id from `junctions.json` (small / large). */
  size: string;
  /** Centre island choice (grass / tree / fountain). */
  island: string;
  /** Whole coins paid when it was built, so removal can refund it. */
  builtCost: number;
  builtDay: number;
  /** Per-arm traffic control (`armId: "signal" | "stop" | ...`). Empty until that step. */
  controls: Record<string, string>;
}

export type SavedJunction = Omit<RoadJunction, 'controls'> & { controls: Record<string, string> };

/** One junction-record edit, with the value it replaces so undo is exact. */
export interface JunctionEdit {
  nodeId: string;
  from: RoadJunction | null;
  to: RoadJunction | null;
}

/** One undoable edit of the graph. Applying and reverting it are exact opposites. */
export interface RoadChange {
  addNodes: RoadNode[];
  removeNodes: RoadNode[];
  addEdges: RoadEdge[];
  removeEdges: RoadEdge[];
  /** Junction records set by this edit (a roundabout conversion, or records pruned by an edit). */
  setJunctions?: JunctionEdit[];
}

export type SavedRoadEdge = Omit<RoadEdge, 'cells'>;

export interface SavedRoadNetwork {
  nodes: RoadNode[];
  edges: SavedRoadEdge[];
  /** Junction records (roundabouts). Saves from before this field may leave it out. */
  junctions?: SavedJunction[];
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
  /** Junction records (roundabouts) keyed by node id. */
  readonly junctions = new Map<string, RoadJunction>();
  private readonly owners = new Map<number, Set<string>>();
  /** The edges at each node, so a big city never searches every road to count the arms of one junction. */
  private readonly arms = new Map<string, Set<RoadEdge>>();
  private nextNode = 1;
  private nextEdge = 1;
  private versionCounter = 0;

  constructor(
    private readonly hooks: CellHooks = { claim: () => {}, release: () => {} },
    private readonly parent: RoadNetwork | null = null,
  ) {}

  /**
   * A copy to try edits on; this graph never sees them. New ids still come from this graph, so what
   * the copy made can be added here later without two roads sharing an id.
   */
  fork(hooks: CellHooks): RoadNetwork {
    const copy = new RoadNetwork(hooks, this);
    for (const [id, node] of this.nodes) copy.nodes.set(id, node);
    for (const [id, edge] of this.edges) copy.edges.set(id, edge);
    for (const [id, record] of this.junctions) copy.junctions.set(id, record);
    return copy;
  }

  /** A copy holds only the sets it changed (empty ones too) and reads the rest from its parent. */
  private ownersOf(index: number): Set<string> | undefined {
    return this.owners.get(index) ?? this.parent?.ownersOf(index);
  }

  private armsOf(nodeId: string): Set<RoadEdge> | undefined {
    return this.arms.get(nodeId) ?? this.parent?.armsOf(nodeId);
  }

  /** Goes up on every change; the renderer rebuilds road meshes when it moves. */
  get version(): number {
    return this.versionCounter;
  }

  newNodeId(): string {
    if (this.parent) return this.parent.newNodeId();
    const id = `n${this.nextNode}`;
    this.nextNode += 1;
    return id;
  }

  newEdgeId(): string {
    if (this.parent) return this.parent.newEdgeId();
    const id = `e${this.nextEdge}`;
    this.nextEdge += 1;
    return id;
  }

  /** Ids of the edges that claim this cell (empty when none). */
  edgesAtCell(index: number): string[] {
    return [...(this.ownersOf(index) ?? [])];
  }

  /** Edges that start or end at a node. */
  edgesAtNode(nodeId: string): RoadEdge[] {
    return [...(this.armsOf(nodeId) ?? [])];
  }

  /** How many roads meet at a node (without building the list). */
  armCount(nodeId: string): number {
    return this.armsOf(nodeId)?.size ?? 0;
  }

  private claim(edge: RoadEdge): void {
    for (const index of edge.cells) {
      let set = this.owners.get(index);
      if (!set) {
        set = new Set(this.parent?.ownersOf(index));
        this.owners.set(index, set);
      }
      const first = set.size === 0;
      set.add(edge.id);
      if (first) this.hooks.claim(index);
    }
  }

  private release(edge: RoadEdge): void {
    for (const index of edge.cells) {
      const held = this.ownersOf(index);
      if (!held) continue;
      const set = this.owners.get(index) ?? new Set(held);
      set.delete(edge.id);
      if (this.parent) this.owners.set(index, set);
      if (set.size === 0) {
        if (!this.parent) this.owners.delete(index);
        this.hooks.release(index);
      }
    }
  }

  private addEdgeRaw(edge: RoadEdge): void {
    this.edges.set(edge.id, edge);
    for (const nodeId of [edge.from, edge.to]) {
      const set = this.arms.get(nodeId);
      if (set) set.add(edge);
      else this.arms.set(nodeId, new Set([...(this.parent?.armsOf(nodeId) ?? []), edge]));
    }
    this.claim(edge);
  }

  private removeEdgeRaw(edge: RoadEdge): void {
    this.release(edge);
    const held = this.edges.get(edge.id) ?? edge;
    this.edges.delete(edge.id);
    for (const nodeId of [held.from, held.to]) {
      const current = this.armsOf(nodeId);
      if (!current) continue;
      const set = this.arms.get(nodeId) ?? new Set(current);
      set.delete(held);
      if (this.parent) this.arms.set(nodeId, set);
      else if (set.size === 0) this.arms.delete(nodeId);
    }
  }

  private setJunction(nodeId: string, record: RoadJunction | null): void {
    if (record) this.junctions.set(nodeId, record);
    else this.junctions.delete(nodeId);
  }

  apply(change: RoadChange): void {
    for (const edge of change.removeEdges) this.removeEdgeRaw(edge);
    for (const node of change.removeNodes) {
      this.nodes.delete(node.id);
      // A junction record on a removed node goes with it; the edit is recorded on the change so
      // undo can put the record back (no builder removes nodes yet — road bulldoze is step 2.5).
      const record = this.junctions.get(node.id);
      if (record) {
        change.setJunctions = [...(change.setJunctions ?? []), { nodeId: node.id, from: record, to: null }];
        this.junctions.delete(node.id);
      }
    }
    for (const node of change.addNodes) this.nodes.set(node.id, node);
    for (const edge of change.addEdges) this.addEdgeRaw(edge);
    for (const edit of change.setJunctions ?? []) this.setJunction(edit.nodeId, edit.to);
    this.versionCounter += 1;
  }

  /**
   * Junction records changed outside a full graph change (a roundabout conversion or removal).
   * The renderer watches `version`, so the ring and the island are redrawn.
   */
  markChanged(): void {
    this.versionCounter += 1;
  }

  revert(change: RoadChange): void {
    for (const edit of [...(change.setJunctions ?? [])].reverse()) this.setJunction(edit.nodeId, edit.from);
    for (const edge of change.addEdges) this.removeEdgeRaw(edge);
    for (const node of change.addNodes) this.nodes.delete(node.id);
    for (const node of change.removeNodes) this.nodes.set(node.id, node);
    for (const edge of change.removeEdges) this.addEdgeRaw(edge);
    this.versionCounter += 1;
  }

  clear(): void {
    for (const edge of [...this.edges.values()]) this.removeEdgeRaw(edge);
    this.nodes.clear();
    this.junctions.clear();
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
      junctions: [...this.junctions.values()].map((record) => ({ ...record, controls: { ...record.controls } })),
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
    for (const record of saved.junctions ?? []) {
      if (this.nodes.has(record.nodeId)) this.junctions.set(record.nodeId, { ...record, controls: { ...record.controls } });
    }
    this.nextNode = Math.max(saved.nextNode, this.nextNode);
    this.nextEdge = Math.max(saved.nextEdge, this.nextEdge);
    this.versionCounter += 1;
  }
}
