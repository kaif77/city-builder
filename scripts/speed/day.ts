/**
 * The work of one midnight, system by system, without the screen (docs/reviews/speed-baseline.md).
 * Run: npx vite-node scripts/speed/day.ts          (all cities)
 *      npx vite-node scripts/speed/day.ts --save DIR   (also writes each city as a file the album can import)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { buildSpeedCity, type SpeedCityKind } from '../../src/test/speedCity';
import { appDay } from '../../src/test/appDay';
import { createClock } from '../../src/engine/clock';
import { captureSave } from '../../src/save/worldState';
import { exportCityFile } from '../../src/save/cityFile';

const at = process.argv.indexOf('--save');
const dir = at > 0 ? process.argv[at + 1] : null;
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

for (const kind of ['highrise', 'mixed'] as SpeedCityKind[]) {
  for (const residents of [10_000, 25_000, 50_000]) {
    const world = buildSpeedCity(residents, kind);
    const buildings = world.buildings.length;
    const people = world.population;
    if (dir) {
      mkdirSync(dir, { recursive: true });
      // Two hours before midnight, so the day turns soon after the city opens.
      const save = captureSave(world, createClock({ day: 30, minute: 1320 }), { id: `speed-${kind}-${residents}` });
      // The flat test ground travels in the save; the map's name only has to be one the game knows.
      save.meta.mapId = 'green-valley';
      save.meta.name = `Speed ${kind} ${residents}`;
      const record = { id: `speed-${kind}-${residents}`, name: save.meta.name, save, autosaves: [], updatedAt: save.savedAt } as never;
      writeFileSync(`${dir}/${kind}-${residents}.city`, await exportCityFile(record));
    }
    const runs: Array<Record<string, number>> = [];
    for (let day = 31; day < 36; day += 1) runs.push(appDay(world, day));
    // The first day fills every cache, so it is left out.
    const measured = runs.slice(1);
    const names = Object.keys(measured[0]);
    const medians = names.map((name) => [name, median(measured.map((run) => run[name]))] as const);
    const total = median(measured.map((run) => Object.values(run).reduce((sum, value) => sum + value, 0)));
    const top = medians.sort((a, b) => b[1] - a[1]).slice(0, 7).map(([name, ms]) => `${name} ${ms.toFixed(0)}`);
    console.log(`${kind} ${people} residents, ${buildings} buildings: ${total.toFixed(0)} ms a day | ${top.join(', ')}`);
  }
}
