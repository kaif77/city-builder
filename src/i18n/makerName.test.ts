import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });

it("keeps the maker's name out of everything a player can read, for now (owner, 2026-12-30)", () => {
  const shipped = ['index.html', 'public/manifest.webmanifest', ...files('src').filter((path) => /\.(tsx?|json|css)$/.test(path) && !path.includes('.test.'))];
  expect(shipped.filter((path) => /4\s?bex/i.test(readFileSync(path, 'utf8')))).toEqual([]);
});
