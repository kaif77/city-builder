import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { shortWarnings } from '../../scripts/trimI18n';
import { CHANGED_CHUNKS, UNUSED_FEATURES, UNUSED_MATERIALS, dropUnusedParts, shortMessages, tightChunks } from '../../scripts/trimThree';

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
  expect(shortMessages("throw new Error( 'THREE.A.b(): Invalid system: ' + x );")).toBe("throw new Error( 'THREE.A' + x );");
  for (const same of ['console.warn( `THREE.A: ${ x } y` );', "console.warn( 'other: c' );"]) expect(shortMessages(same)).toBe(same);
});

it("shortens the translation library's warnings, which only its debug mode shows, and nothing else (scripts/trimI18n.ts)", () => {
  expect(shortWarnings("a\nthis.logger.warn(`no ${x} for: ${y}`, 'so (really), stop', list);")).toBe("a\nthis.logger.warn('i18next:2', list);");
  for (const same of ["this.logger.error('bad');", "this.logger.warn(error);", "throw new Error('bad');", "console.warn('missing');"]) expect(shortWarnings(same)).toBe(same);
  const library = readFileSync(join('node_modules', 'i18next', 'dist', 'esm', 'i18next.js'), 'utf8');
  expect(shortWarnings(library).match(/'i18next:\d+'/g)!.length).toBeGreaterThan(15);
  expect(readFileSync(join('src', 'i18n', 'index.ts'), 'utf8')).not.toMatch(/debug:/);
});

it('takes only spaces out of the shader building blocks', () => {
  const chunk = (text: string) => `var fog = "${text}";`;
  expect(tightChunks(chunk('float a = b * ( c - d );\\n#define X ( a = b )\\nint e = - 1;'))).toBe(chunk('float a=b*(c - d);\\n#define X ( a = b )\\nint e=- 1;'));
  const whole = 'const fragment$a = "vec4 a = b;";';
  expect(tightChunks(whole)).toBe(whole);
  // Every block our own code reads by name keeps its text.
  const named = sources('src').flatMap((path) => [...readFileSync(path, 'utf8').matchAll(/\b(?:ShaderChunk|chunks)\.([a-z]\w*_\w+)/g)].map((match) => match[1]));
  expect(named.length).toBeGreaterThan(1);
  for (const name of named) expect(CHANGED_CHUNKS).toContain(name);
  const library = readFileSync(join('node_modules', 'three', 'build', 'three.module.js'), 'utf8');
  for (const name of CHANGED_CHUNKS) expect(tightChunks(library)).toContain(library.split('\n').find((line) => line.startsWith(`var ${name} = `)));
  const short = tightChunks(library);
  expect(short.length).toBeLessThan(library.length - 1000);
  expect(short.replace(/ /g, '')).toBe(library.replace(/ /g, ''));
});
