import i18n, { type i18n as I18nInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import { oneThingPlugin } from './oneThing';

export const SUPPORTED_LANGUAGES = ['en', 'si', 'ta'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];
export const FALLBACK_LANGUAGE: Language = 'en';

/**
 * Owner rule 2026-11-14: English only until the MVP is finished.
 * The Sinhala and Tamil files stay in the repo for later but are not offered
 * in the UI yet. Re-add them here after the MVP (end of Phase 16).
 */
export const ENABLED_LANGUAGES = ['en'] as const;

export const LANGUAGE_LABEL_KEYS: Record<Language, string> = {
  en: 'language.en',
  si: 'language.si',
  ta: 'language.ta',
};

type LocaleModule = { default: Record<string, unknown> };

/** Not part of the finished build while only English is offered: put them back together with ENABLED_LANGUAGES. */
const lazyLoaders: Partial<Record<Language, () => Promise<LocaleModule>>> = import.meta.env.PROD
  ? {}
  : {
      si: () => import('./locales/si.json'),
      ta: () => import('./locales/ta.json'),
    };

export function isLanguage(value: string): value is Language {
  return (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export function isEnabledLanguage(value: string): value is Language {
  return (ENABLED_LANGUAGES as readonly string[]).includes(value);
}

/** Warn about a missing key, then fall back to English. */
export function reportMissingKey(lngs: readonly string[], key: string): void {
  const message = `[i18n] missing key "${key}" for ${lngs.join(', ')}`;
  if (typeof console !== 'undefined') console.warn(message);
}

export function createI18n(): I18nInstance {
  const instance = i18n.createInstance();
  instance.use(oneThingPlugin);
  void instance.init({
    resources: { en: { translation: en } },
    lng: FALLBACK_LANGUAGE,
    fallbackLng: FALLBACK_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    // Our text files use single braces (`{day}`), the format in the build spec.
    interpolation: { escapeValue: false, prefix: '{', suffix: '}' },
    postProcess: ['oneThing'],
    returnNull: false,
    saveMissing: true,
    missingKeyHandler: (lngs, _ns, key) => reportMissingKey(lngs, key),
  });
  instance.use(initReactI18next);
  return instance;
}

/** Language files are small and loaded on demand (< 200 KB each). */
export async function loadLanguage(instance: I18nInstance, language: Language): Promise<void> {
  if (language === 'en') return;
  if (instance.hasResourceBundle(language, 'translation')) return;
  const load = lazyLoaders[language];
  if (!load) return;
  const module = await load();
  instance.addResourceBundle(language, 'translation', module.default, true, true);
}

export async function changeLanguage(instance: I18nInstance, language: Language): Promise<void> {
  await loadLanguage(instance, language);
  await instance.changeLanguage(language);
}

export const resources = {
  en: { translation: en },
} as const;
