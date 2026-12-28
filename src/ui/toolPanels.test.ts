import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { toolBelongsTo } from './toolPanels';

/** Closing a panel puts its tool away, for every tool (play-test findings 84 and 90). */
const PAIRS: Array<[string, string]> = [
  ['bulldoze', 'bulldoze'], ['road', 'roads'], ['roundabout', 'roads'], ['zone', 'zones'], ['dezone', 'zones'],
  ['district', 'districts'], ['utility', 'utilities'], ['powerLine', 'utilities'], ['service', 'services'],
  ['service', 'parks'], ['service-inspect', 'services'], ['park-area', 'parks'], ['decor:place', 'yard'],
  ['surface:paint', 'surfaces'], ['landmark:place', 'landmarks'], ['disaster', 'disasters'], ['rebuildRuin', 'disasters'],
  ['busStop', 'transport'], ['busLine', 'transport'], ['trafficControl', 'transport'], ['place', 'housing'],
  ['place', 'industry'], ['raise', 'terrain'],
];

describe('a tool is only in hand while its own panel is open', () => {
  it.each(PAIRS)('%s belongs to %s, and to no closed or unrelated panel', (tool, panel) => {
    expect(toolBelongsTo(tool, panel)).toBe(true);
    expect(toolBelongsTo(tool, null)).toBe(false);
    expect(toolBelongsTo(tool, 'budget')).toBe(false);
  });
});

describe('a panel that arms a tool can be folded', () => {
  // Closing it would put the tool away, so without a fold the panel would hide the ground the tool needs.
  it.each(['Disaster', 'Districts', 'Landmarks', 'Place', 'Services', 'Surfaces', 'Terrain', 'Transport', 'Utility', 'Yard', 'Zone'])('%s', (name) => {
    const code = readFileSync(`src/ui/${name}Panel.tsx`, 'utf8');
    expect(code).toMatch(/<FoldButton |data-testid="panel-fold"/);
    expect(code).toMatch(/fold\.folded \? '[^']*folded/);
  });
});
