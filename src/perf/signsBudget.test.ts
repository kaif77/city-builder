import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { CityWarning } from '../engine/cityWarnings';
import { solveUtilities } from '../engine/utilities';
import { supplyPins } from '../render/supplyPins';
import { sitePins } from '../render/sitePins';
import { SignLayer } from '../signs/layer';
import { moreSigns } from '../signs/problems';
import { buildSpeedCity } from '../test/speedCity';

/**
 * Signs in a city of 50,000 where every building is dark (building-signs.md §17). They are worked out again only when
 * something changed, at most every 300 ms, so one round must fit in a picture or two; following the camera must be free.
 */
describe('signs in a big dark city', () => {
  it('are worked out within a picture, and follow the camera for next to nothing', () => {
    const world = buildSpeedCity(50_000, 'mixed');
    world.utilities = [];
    world.touchUtilities();
    const report = solveUtilities(world);
    const warnings: CityWarning[] = [];
    const layer = new SignLayer(world, { warnings: () => warnings, clock: () => ({ day: 1, hour: 1 }), text: () => 'No power here.', sound: vi.fn() });
    const camera = new THREE.PerspectiveCamera(45, 1.6, 1, 5000);
    camera.position.set(0, 900, 400);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const best = (run: () => void, times: number) => {
      const all = Array.from({ length: times }, () => { const from = performance.now(); run(); return performance.now() - from; });
      return Math.min(...all);
    };
    for (const cell of [1, 16]) {
      const old = best(() => { supplyPins(world, report, cell); sitePins(world, cell); }, 8);
      let pins = supplyPins(world, report, cell);
      const all = best(() => { pins = supplyPins(world, report, cell, moreSigns(world, warnings, 1)); layer.sync([...pins, ...sitePins(world, cell)]); }, 8);
      let mark = 0;
      const area = { left: 60, top: 80, right: 1400, bottom: 800 };
      const step = best(() => {
        mark += 1;
        layer.frame({ camera, width: 1440, height: 900, yaw: 0, x: 128, z: 128, mark: String(mark) });
        layer.step(100, { tool: false, quiet: false, phone: false, running: true }, area, []);
      }, 30);
      console.info(`${world.buildings.length} buildings, ${pins.length} signs: before ${old.toFixed(1)} ms, now ${all.toFixed(1)} ms; one look ${step.toFixed(2)} ms`);
      expect(pins.length).toBeGreaterThan(0);
      // The test runner is about half as fast as the game.
      expect(all).toBeLessThan(60);
      expect(step).toBeLessThan(6);
    }
  }, 60_000);
});
