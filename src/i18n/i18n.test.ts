import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import i18n from 'i18next';
import en from './locales/en.json';
import si from './locales/si.json';
import ta from './locales/ta.json';
import { changeLanguage, createI18n, isLanguage, loadLanguage } from './index';

function flattenKeys(value: Record<string, unknown>, prefix = ''): string[] {
  const keys: string[] = [];
  for (const [key, child] of Object.entries(value)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === 'object') keys.push(...flattenKeys(child as Record<string, unknown>, path));
    else keys.push(path);
  }
  return keys.sort();
}

function flattenValues(value: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of flattenKeys(value)) {
    const parts = key.split('.');
    let cursor: unknown = value;
    for (const part of parts) cursor = (cursor as Record<string, unknown>)[part];
    out[key] = cursor;
  }
  return out;
}

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (full.endsWith('.tsx') || full.endsWith('.ts')) out.push(full);
  }
  return out;
}

describe('languages', () => {
  const languages = { en, si, ta } as const;

  it('launches English, Sinhala and Tamil', () => {
    expect(isLanguage('en')).toBe(true);
    expect(isLanguage('si')).toBe(true);
    expect(isLanguage('ta')).toBe(true);
    expect(isLanguage('fr')).toBe(false);
  });

  it('has the same key set in every language', () => {
    const base = flattenKeys(en as Record<string, unknown>);
    expect(flattenKeys(si as Record<string, unknown>)).toEqual(base);
    expect(flattenKeys(ta as Record<string, unknown>)).toEqual(base);
  });

  it('has no empty translation values', () => {
    for (const [language, bundle] of Object.entries(languages)) {
      for (const [key, value] of Object.entries(flattenValues(bundle as Record<string, unknown>))) {
        expect(typeof value, `${language}.${key}`).toBe('string');
        expect((value as string).trim(), `${language}.${key}`).not.toBe('');
      }
    }
  });

  it('every key used by the UI exists in English', () => {
    const base = new Set(flattenKeys(en as Record<string, unknown>));
    const used = new Set<string>();
    for (const file of sourceFiles(join(process.cwd(), 'src'))) {
      if (file.includes('.test.')) continue;
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/\bt\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
        used.add(match[1]);
      }
    }
    const missing = [...used].filter((key) => !base.has(key));
    expect(missing, `missing keys: ${missing.join(', ')}`).toEqual([]);
  });

  it('loads Sinhala lazily and switches text without losing state', async () => {
    const instance = createI18n();
    await instance.init();
    expect(instance.t('title.newCity')).toBe('New City');
    await changeLanguage(instance, 'si');
    expect(instance.language).toBe('si');
    expect(instance.t('title.newCity')).toBe('නව නගරයක්');
  });

  it('loads Tamil lazily', async () => {
    const instance = createI18n();
    await instance.init();
    await loadLanguage(instance, 'ta');
    await instance.changeLanguage('ta');
    expect(instance.t('title.newCity')).toBe('புதிய நகரம்');
  });

  it('falls back to English when the current language lacks a key', async () => {
    const instance = i18n.createInstance();
    await instance.init({
      resources: {
        en: { translation: { onlyEnglish: 'English text' } },
        si: { translation: {} },
      },
      lng: 'si',
      fallbackLng: 'en',
    });
    expect(instance.t('onlyEnglish')).toBe('English text');
  });

  it('logs a key that is missing everywhere and keeps the game running', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const instance = i18n.createInstance();
    await instance.init({
      resources: { en: { translation: {} }, si: { translation: {} } },
      lng: 'si',
      fallbackLng: 'en',
      saveMissing: true,
      missingKeyHandler: (lngs, _ns, key) => {
        console.warn(`missing ${key} for ${lngs.join(',')}`);
      },
    });
    expect(instance.t('totally.missing')).toBe('totally.missing');
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('keeps each language file small enough to lazy-load', () => {
    for (const file of ['en.json', 'si.json', 'ta.json']) {
      const bytes = statSync(join(process.cwd(), 'src/i18n/locales', file)).size;
      expect(bytes).toBeLessThan(200 * 1024);
    }
  });
});
