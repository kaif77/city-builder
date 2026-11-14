import { isEnabledLanguage, type Language } from './i18n';

export interface Preferences {
  language: Language;
  uiScale: number;
}

const STORAGE_KEY = 'terra-nova.preferences';
const DEFAULTS: Preferences = { language: 'en', uiScale: 100 };

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function safeStorage(): StorageLike | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function loadPreferences(storage: StorageLike | null = safeStorage()): Preferences {
  if (!storage) return { ...DEFAULTS };
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULTS };
    const parsed = JSON.parse(raw) as Partial<Preferences>;
    const language =
      typeof parsed.language === 'string' && isEnabledLanguage(parsed.language)
        ? parsed.language
        : DEFAULTS.language;
    const uiScale = typeof parsed.uiScale === 'number' && Number.isFinite(parsed.uiScale)
      ? Math.min(130, Math.max(85, parsed.uiScale))
      : DEFAULTS.uiScale;
    return { language, uiScale };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePreferences(prefs: Preferences, storage: StorageLike | null = safeStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Private browsing or full storage: preferences simply do not persist.
  }
}
