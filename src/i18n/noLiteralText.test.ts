import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function uiFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...uiFiles(full));
    else if (full.endsWith('.tsx')) out.push(full);
  }
  return out;
}

/**
 * CI check from the languages spec: player-facing text must come from i18n,
 * never from a literal string inside JSX.
 */
describe('no hard-coded UI text', () => {
  it('finds no literal words between JSX tags', () => {
    const offenders: string[] = [];
    const files = [...uiFiles(join(process.cwd(), 'src/ui')), join(process.cwd(), 'src/App.tsx')];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      const matches = text.match(/>[^<>{}\n]*[A-Za-z][^<>{}\n]*</g) ?? [];
      for (const match of matches) {
        const inner = match.slice(1, -1).trim();
        if (inner && !inner.startsWith('//')) offenders.push(`${file}: ${inner}`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
