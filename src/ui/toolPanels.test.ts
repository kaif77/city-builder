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
