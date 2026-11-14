import { generateWorldData, type NewCityOptions } from './mapGen';
import { TerrainWorld, type WorldInit } from './world';

export type BuildStage = 'shaping' | 'water' | 'ready';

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
    return new TerrainWorld(data);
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
        resolve(new TerrainWorld(data));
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
          finish(new TerrainWorld(data));
        } catch (error) {
          finish(undefined, new Error(event.data.message ?? String(error)));
        }
        return;
      }
      onStage?.('water');
      onStage?.('ready');
      finish(new TerrainWorld(event.data.data));
    };
    worker.onerror = (event) => {
      try {
        const data = generateWorldData(options);
        onStage?.('water');
        onStage?.('ready');
        finish(new TerrainWorld(data));
      } catch (error) {
        finish(undefined, event.error ?? error);
      }
    };
    worker.postMessage(options);
  });
}

export function buildWorldSync(options: NewCityOptions): TerrainWorld {
  return new TerrainWorld(generateWorldData(options));
}
