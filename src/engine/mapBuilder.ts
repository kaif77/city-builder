import { generateWorldData, type NewCityOptions } from './mapGen';
import { addStartingRoad } from './cityLink';
import { TerrainWorld, type WorldInit } from './world';

export type BuildStage = 'shaping' | 'water' | 'ready';

/**
 * A new city's world, with the road from its map's entrance already built (C-2.6). Loading a save
 * never comes through here, so a reloaded city gets no second starting road.
 */
function makeWorld(data: WorldInit): TerrainWorld {
  const world = new TerrainWorld(data);
  addStartingRoad(world);
  return world;
}

/**
 * Build a new world. The browser uses a Web Worker so a 384×384 map never
 * freezes the UI. Tests and very old browsers use the sync path.
 */
export async function buildWorld(
  options: NewCityOptions,
  onStage?: (stage: BuildStage) => void,
): Promise<TerrainWorld> {
  onStage?.('shaping');
  if (typeof Worker === 'undefined') {
    const data = generateWorldData(options);
    onStage?.('water');
    onStage?.('ready');
    return makeWorld(data);
  }

  return new Promise((resolve, reject) => {
    let settled = false;
    let worker: Worker;
    try {
      worker = new Worker(new URL('./mapWorker.ts', import.meta.url), { type: 'module' });
    } catch {
      try {
        const data = generateWorldData(options);
        onStage?.('water');
        onStage?.('ready');
        resolve(makeWorld(data));
      } catch (error) {
        reject(error);
      }
      return;
    }
    const finish = (world?: TerrainWorld, error?: unknown) => {
      if (settled) return;
      settled = true;
      worker.terminate();
      if (world) resolve(world);
      else reject(error);
    };
    worker.onmessage = (event: MessageEvent<{ ok: boolean; data?: WorldInit; message?: string }>) => {
      if (!event.data.ok || !event.data.data) {
        try {
          onStage?.('water');
          const data = generateWorldData(options);
          onStage?.('ready');
          finish(makeWorld(data));
        } catch (error) {
          finish(undefined, new Error(event.data.message ?? String(error)));
        }
        return;
      }
      onStage?.('water');
      onStage?.('ready');
      finish(makeWorld(event.data.data));
    };
    worker.onerror = (event) => {
      try {
        const data = generateWorldData(options);
        onStage?.('water');
        onStage?.('ready');
        finish(makeWorld(data));
      } catch (error) {
        finish(undefined, event.error ?? error);
      }
    };
    worker.postMessage(options);
  });
}

export function buildWorldSync(options: NewCityOptions): TerrainWorld {
  return makeWorld(generateWorldData(options));
}
