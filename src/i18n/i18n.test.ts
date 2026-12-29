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

  // Owner rule 2026-11-14: English is the only language written until the MVP.
  // The kept Sinhala/Tamil files stay untouched, so English may add keys; they
  // must still be a subset (no orphan keys) and fall back to English.
  it('keeps the kept Sinhala and Tamil keys inside English', () => {
    const base = new Set(flattenKeys(en as Record<string, unknown>));
    for (const bundle of [si, ta]) {
      const orphan = flattenKeys(bundle as Record<string, unknown>).filter((key) => !base.has(key));
      expect(orphan).toEqual([]);
    }
  });

  it('fills the single-brace placeholders used by the game text', async () => {
    const instance = createI18n();
    await instance.init();
    expect(instance.t('hud.day', { day: 4 })).toBe('Day 4');
    expect(instance.t('msg.place.blocked', { name: 'Little Cottage' })).toBe('Blocked by Little Cottage');
    expect(instance.t('msg.lock.style', { n: 2000 })).toBe('This style unlocks at 2000 residents.');
  });

  it('says "1 cell" and "5 cells" in the terrain area label', async () => {
    const instance = createI18n();
    await instance.init();
    expect(instance.t('terrain.preview.area', { tool: 'Lake', count: 1, cost: 'X' })).toBe('Lake · 1 cell · X');
    expect(instance.t('terrain.preview.area', { tool: 'Lake', count: 5, cost: 'X' })).toBe('Lake · 5 cells · X');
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
    // The texts that load after the start count too.
    const later = readdirSync(join(process.cwd(), 'src/i18n/locales/late')).map((file) => [file, JSON.parse(readFileSync(join(process.cwd(), 'src/i18n/locales/late', file), 'utf8'))] as const);
    const base = new Set([en, ...later.map(([file, texts]) => (file === 'decisions.json' ? { decision: texts } : texts))].flatMap((texts) => flattenKeys(texts as Record<string, unknown>)));
    const used = new Set<string>();
    for (const file of sourceFiles(join(process.cwd(), 'src'))) {
      if (file.includes('.test.')) continue;
      const text = readFileSync(file, 'utf8');
      for (const match of text.matchAll(/\bt\(\s*['"]([a-zA-Z0-9_.]+)['"]/g)) {
        used.add(match[1]);
      }
    }
    // Plural keys live as key_one / key_other (i18next picks one from `count`).
    const missing = [...used].filter((key) => !base.has(key) && !(base.has(`${key}_one`) && base.has(`${key}_other`)));
    expect(missing, `missing keys: ${missing.join(', ')}`).toEqual([]);
  });

  it('has a short tile name, price and capacity text for every road type', async () => {
    const { ROAD_TYPES } = await import('../engine/roads');
    const instance = createI18n();
    await instance.init();
    for (const type of ROAD_TYPES) {
      expect(instance.exists(`road.short.${type.id}`), type.id).toBe(true);
      expect(instance.exists(type.nameKey), type.id).toBe(true);
    }
    expect(instance.t('road.tile.price', { cost: '60' })).toBe('60 / tile');
    expect(instance.t('road.panel.capacity', { n: 600 })).toBe('600 veh/h');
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
