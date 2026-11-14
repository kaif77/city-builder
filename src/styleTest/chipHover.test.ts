import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(process.cwd(), 'src/styles.css'), 'utf8');

describe('chip and tile hover (owner fix list item 1)', () => {
  it('an active chip and an armed terrain tile keep their dark fill while hovered or focused', () => {
    for (const selector of ['button.chip.active:hover:not(:disabled)', 'button.terrain-tool.armed:hover:not(:disabled)']) {
      const at = css.indexOf(selector);
      expect(at, selector).toBeGreaterThan(-1);
      const block = css.slice(at, css.indexOf('}', at));
      expect(block).toContain('background: var(--ink)');
      expect(block).toContain('color: var(--paper)');
    }
  });

  it('that rule comes after the global hover rule so it wins', () => {
    expect(css.indexOf('button.chip.active:hover:not(:disabled)')).toBeGreaterThan(css.indexOf('button:hover:not(:disabled)'));
  });
});
