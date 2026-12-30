import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { UNUSED_FEATURES, UNUSED_MATERIALS, dropUnusedParts, shortMessages } from '../../scripts/trimThree';

const UNUSED = [...UNUSED_MATERIALS.map((name) => `${name}Material`), ...UNUSED_FEATURES];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

it('draws with no material whose shader is left out of the download, and uses no headset (scripts/trimThree.ts)', () => {
  expect(UNUSED.length).toBeGreaterThan(3);
  const bad = new RegExp(`\\b(${UNUSED.join('|')})\\b|\\.(xr|environment)\\b`);
  expect(sources('src').filter((path) => !path.startsWith(join('src', 'tools')) && bad.test(readFileSync(path, 'utf8')))).toEqual([]);
});

it('leaves out only the switched-off parts of a shader', () => {
  const lines = (...text: string[]) => text.join('\\n');
  expect(dropUnusedParts(lines('a', '#ifdef USE_SHEEN', 'b', '#if X', 'c', '#endif', '#else', 'd', '#endif', 'e'))).toBe(lines('a', 'd', 'e'));
  expect(dropUnusedParts(lines('#ifdef USE_FOG', 'b', '#ifdef USE_SHEEN', 'c', '#endif', '#else', 'd', '#endif'))).toBe(lines('#ifdef USE_FOG', 'b', '#else', 'd', '#endif'));
  expect(dropUnusedParts(lines('#ifdef USE_SHEEN', 'b', '#elif defined( X )', 'c', '#else', 'd', '#endif'))).toBe(lines('#if defined( X )', 'c', '#else', 'd', '#endif'));
  expect(() => dropUnusedParts('#ifdef USE_SHEEN')).toThrow();
});

it('shortens the library\'s messages to the part they come from, and touches nothing else', () => {
  expect(shortMessages("console.warn( 'THREE.Color: It\\'s unknown ' + name );")).toBe("console.warn( 'THREE.Color' + name );");
  expect(shortMessages('console.error( "THREE.WebGLProgram: bad", log );')).toBe('console.error( "THREE.WebGLProgram", log );');
  for (const same of ["console.log( 'THREE.A: b' );", 'console.warn( `THREE.A: ${ x } y` );', "throw new Error( 'THREE.A: b' );", "console.warn( 'other: c' );"]) expect(shortMessages(same)).toBe(same);
});
