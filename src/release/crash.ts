import release from '../data/release.json';
import { CURRENT_SAVE_VERSION } from '../save/schema';

/**
 * Crash reports without personal data (pwa-release.md §2c, §15; owner answers 10 and 11).
 *
 * Everything here works with no account and no network: the last `bufferSize` errors stay in this
 * browser so About can copy them. When the owner puts a Sentry key in `release.json`, the same
 * entries are also sent — stripped of the city name, the save and anything the player typed.
 */

export const CRASH_KEY = 'terra-nova.errors';

export type CrashKind = 'error' | 'rejection' | 'boundary';

export interface CrashEntry {
  at: string;
  kind: CrashKind;
  message: string;
  stack?: string;
  /** A one-line description of the city being played: size, preset, save version — never its name. */
  context: string;
}

export interface CrashContext {
  saveVersion?: number;
  mapSize?: number;
  preset?: string;
  cityName?: string;
}

const MAX_TEXT = 2000;

/** Replace anything the owner asked us never to send, and keep the text short. */
export function redact(text: string, secrets: string[] = []): string {
  let out = text;
  for (const secret of secrets) {
    if (!secret || secret.trim().length < 2) continue;
    out = out.split(secret).join('[removed]');
  }
  return out.length > MAX_TEXT ? `${out.slice(0, MAX_TEXT)}…` : out;
}

/** The context line an error carries. The city's name is deliberately not part of it. */
export function contextLine(context: CrashContext = {}): string {
  const parts = [
    `version ${release.version}`,
    `save ${context.saveVersion ?? CURRENT_SAVE_VERSION}`,
    context.mapSize ? `${context.mapSize} map` : 'no map',
    context.preset ? `${context.preset} graphics` : 'graphics unknown',
  ];
  return parts.join(' · ');
}

function isEntry(value: unknown): value is CrashEntry {
  if (!value || typeof value !== 'object') return false;
  const entry = value as Record<string, unknown>;
  return typeof entry.at === 'string' && typeof entry.message === 'string' && typeof entry.kind === 'string';
}

export function readCrashes(storage: Storage | null = safeStorage()): CrashEntry[] {
  if (!storage) return [];
  try {
    const parsed: unknown = JSON.parse(storage.getItem(CRASH_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter(isEntry).slice(-release.crash.bufferSize) : [];
  } catch {
    return [];
  }
}

/** Add one entry, keeping only the newest `bufferSize`. Never throws. */
export function pushCrash(entry: Omit<CrashEntry, 'at'> & { at?: string }, storage: Storage | null = safeStorage()): CrashEntry[] {
  const full: CrashEntry = { at: entry.at ?? new Date().toISOString(), ...entry, message: redact(entry.message) };
  const next = [...readCrashes(storage), full].slice(-release.crash.bufferSize);
  if (storage) {
    try {
      storage.setItem(CRASH_KEY, JSON.stringify(next));
    } catch {
      // Blocked storage only costs the local copy.
    }
  }
  return next;
}

export function clearCrashes(storage: Storage | null = safeStorage()): void {
  if (!storage) return;
  try {
    storage.removeItem(CRASH_KEY);
  } catch {
    // ignore
  }
}

/** The text behind About's "Copy error details". No city name, no save. */
export function crashReportText(entries: CrashEntry[], context: CrashContext = {}): string {
  const header = `Terra Nova error report\n${contextLine(context)}`;
  if (entries.length === 0) return `${header}\nNo errors recorded.`;
  const lines = entries.map((entry) => {
    const where = entry.stack ? `\n  ${redact(entry.stack).split('\n').slice(0, 4).join('\n  ')}` : '';
    return `\n[${entry.at}] ${entry.kind}: ${redact(entry.message, [context.cityName ?? ''])}${where}`;
  });
  return `${header}${lines.join('\n')}`;
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export interface CrashHandlerOptions {
  context?: CrashContext;
  storage?: Storage | null;
  /** Called for every captured entry, so the Sentry client (when configured) can send it too. */
  onEntry?: (entry: CrashEntry) => void;
}

/**
 * Catch what React cannot: errors thrown outside a render, and rejected promises. Returns the
 * cleanup, so a test (or a hot reload) can remove the listeners again.
 */
export function installCrashHandlers(options: CrashHandlerOptions = {}): () => void {
  const storage = options.storage ?? safeStorage();
  const record = (kind: CrashKind, error: unknown) => {
    const message = error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unknown error';
    const stack = error instanceof Error ? error.stack : undefined;
    const entry: CrashEntry = {
      at: new Date().toISOString(),
      kind,
      message: redact(message, [options.context?.cityName ?? '']),
      stack: stack ? redact(stack, [options.context?.cityName ?? '']) : undefined,
      context: contextLine(options.context),
    };
    pushCrash(entry, storage);
    options.onEntry?.(entry);
  };
  const onError = (event: ErrorEvent) => record('error', event.error ?? event.message);
  const onRejection = (event: PromiseRejectionEvent) => record('rejection', event.reason);
  if (typeof window !== 'undefined') {
    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onRejection);
  }
  return () => {
    if (typeof window === 'undefined') return;
    window.removeEventListener('error', onError);
    window.removeEventListener('unhandledrejection', onRejection);
  };
}
