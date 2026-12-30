import type { Plugin } from 'vite';

/**
 * The translation library's warnings for people who write code. They only show in its debug mode, which the game never
 * switches on, so a player gets the line number instead of the sentence. The game's own warning for a missing text
 * (`reportMissingKey`) and everything the library reports as an error are not touched.
 */
export function shortWarnings(code: string): string {
  const text = String.raw`(?:'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|\x60(?:[^\x60\\\n]|\\.)*\x60)`;
  const call = new RegExp(String.raw`(\.logger\.(?:warn|log)\()${text}(?:, ${text})*(?=[,)])`, 'g');
  return code.split('\n').map((line, at) => line.replace(call, `$1'i18next:${at + 1}'`)).join('\n');
}

export function trimI18n(): Plugin {
  return {
    name: 'trim-i18n',
    apply: 'build',
    enforce: 'pre',
    transform: (code, id) => {
      if (!/\/i18next\/dist\/esm\/i18next\.js$/.test(id)) return null;
      const short = shortWarnings(code);
      if (short === code) throw new Error('trim-i18n: no warning was found; look at the new version of i18next');
      return { code: short, map: null };
    },
  };
}
