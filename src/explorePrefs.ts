import { CARS, CAR_COLOURS, WALK } from './engine/explore';

/**
 * What walk and drive mode remember between visits (drive-mode.md §10, walk-mode.md §14): the last
 * car and colour, the walker's look, and the two comfort options. Kept apart from the main
 * preferences file so a failure here can never lose the player's keymap or volumes.
 */
export interface ExplorePrefs {
  carId: string;
  colour: number;
  /** Index into the four walker looks. */
  look: number;
  /** Motion-sickness option: no head bob and a wider field of view (walk-mode.md §14). */
  comfort: boolean;
  /** Assisted steering (drive-mode.md §14). */
  assist: boolean;
}

export const EXPLORE_KEY = 'terra-nova.explore';

export const DEFAULT_EXPLORE: ExplorePrefs = { carId: 'sedan', colour: CAR_COLOURS[0], look: 0, comfort: false, assist: false };

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

function safeStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function normalizeExplore(value: unknown): ExplorePrefs {
  const raw = (value && typeof value === 'object' ? value : {}) as Partial<ExplorePrefs>;
  const carId = CARS.some((car) => car.id === raw.carId) ? (raw.carId as string) : DEFAULT_EXPLORE.carId;
  const colour = typeof raw.colour === 'number' && CAR_COLOURS.includes(raw.colour) ? raw.colour : DEFAULT_EXPLORE.colour;
  const look =
    typeof raw.look === 'number' && Number.isInteger(raw.look) && raw.look >= 0 && raw.look < WALK.looks.length ? raw.look : 0;
  return { carId, colour, look, comfort: raw.comfort === true, assist: raw.assist === true };
}

export function loadExplorePrefs(storage: StorageLike | null = safeStorage()): ExplorePrefs {
  if (!storage) return { ...DEFAULT_EXPLORE };
  try {
    const raw = storage.getItem(EXPLORE_KEY);
    return raw ? normalizeExplore(JSON.parse(raw)) : { ...DEFAULT_EXPLORE };
  } catch {
    return { ...DEFAULT_EXPLORE };
  }
}

export function saveExplorePrefs(prefs: ExplorePrefs, storage: StorageLike | null = safeStorage()): void {
  if (!storage) return;
  try {
    storage.setItem(EXPLORE_KEY, JSON.stringify(normalizeExplore(prefs)));
  } catch {
    // Private browsing or full storage: the choice simply does not persist.
  }
}
