import { describe, expect, it } from 'vitest';
import layersData from '../data/layers.json';
import en from '../i18n/locales/en.json';
import { flatWorld } from '../test/worlds';
import { LAYERS, layerDef, layerView, type LayerId } from './layers';
import { SERVICES, type ServiceId } from './services';

/**
 * The map layers (map-layers.md, Phase 6 finish).
 *
 * Each service's own test checks that layer's numbers; this file checks the promise every layer
 * keeps: a name, a legend, one plain sentence, a tint grid, and — for the five service layers — a
 * build shortcut that opens Services on the right tab (the land-value layer opens Parks, because that
 * is what raises it).
 */

const english = en as unknown as {
  layer: Record<string, { name?: string; sentence?: string; legend?: Record<string, string>; build?: string }>;
};

describe('map layers (map-layers.md)', () => {
  it('every layer has a name, a legend, one plain sentence and a tint grid', () => {
    const world = flatWorld({ size: 64, mode: 'classic' });
    expect(LAYERS.length).toBeGreaterThanOrEqual(11);
    for (const def of LAYERS) {
      expect(layerDef(def.id)?.id).toBe(def.id);
      expect(['problem', 'intensity', 'value']).toContain(def.ramp);
      expect(def.legend.length, def.id).toBeGreaterThanOrEqual(2);
      const words = english.layer[def.id];
      expect(words?.name, def.id).toBeTruthy();
      expect(words?.sentence, def.id).toBeTruthy();
      for (const key of def.legend) {
        const last = key.split('.').pop() ?? key;
        expect(words?.legend?.[last], key).toBeTruthy();
      }
      const view = layerView(world, def.id as LayerId);
      expect(view.id).toBe(def.id);
      expect(view.grid.length, def.id).toBe(view.res * view.res);
      expect(Number.isFinite(view.n), def.id).toBe(true);
      expect(Number.isFinite(view.total), def.id).toBe(true);
      expect(Number.isFinite(view.max), def.id).toBe(true);
    }
  });

  it('every service layer opens the Services panel on its own tab, with its own words', () => {
    const tabs = new Set(SERVICES.map((service) => service.id));
    const serviceLayers = LAYERS.filter((layer) => layer.buildTab);
    expect(serviceLayers.map((layer) => layer.id).sort()).toEqual([
      'crime',
      'education',
      'fire',
      'health',
      'landValue',
      'parks',
    ]);
    for (const def of serviceLayers) {
      expect(def.buildCategory).toBe('services');
      expect(tabs.has(def.buildTab as ServiceId), def.id).toBe(true);
      expect(def.buildLabelKey).toBe(`layer.${def.id}.build`);
      expect(english.layer[def.id]?.build, def.id).toBeTruthy();
    }
  });

  it('the list in layers.json is the list the game draws', () => {
    expect(LAYERS.map((layer) => layer.id)).toEqual(layersData.layers.map((layer) => layer.id));
  });
});
