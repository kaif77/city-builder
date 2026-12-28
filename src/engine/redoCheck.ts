import type { UndoCheck } from './commands';
import { buildRefusal } from './ladder';
import type { TerrainWorld } from './world';

/**
 * May a placement be put back by redo? Time passes between an undo and a redo, so the same two rules
 * the first click met are asked again: the ground is still free (a home may have grown on it), and the
 * city can still pay. `ownId` is the building being edited, whose own cells never block it.
 */
export function redoCheck(
  world: TerrainWorld,
  cells: ReadonlyArray<{ x: number; z: number }>,
  price: number,
  ownId?: string,
): UndoCheck {
  for (const cell of cells) {
    const occupant = world.occupantAt(cell.x, cell.z);
    if ((occupant && occupant.id !== ownId) || world.roadCells.has(world.cellIndex(cell.x, cell.z))) {
      return { ok: false, reasonKey: 'msg.undo.blockedByLater' };
    }
  }
  const refusal = buildRefusal(world, world.treasury, price);
  return refusal ? { ok: false, reasonKey: refusal, reasonVars: { cost: price } } : { ok: true };
}
