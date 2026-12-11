/** localStorage persistence (key "subsheet:v1"): preferences, locked rounds per puzzle, stats. Never throws. */
import { type Stats, emptyStats } from './stats';
import type { LockedRound } from './session';

export type ThemeName = 'paper' | 'club';

export interface DaySave {
  locks: Partial<Record<number, LockedRound>>;
  completedAt?: number;
  /** True once this finished session was folded into the stats. */
  counted?: boolean;
}

export interface SaveV1 {
  v: 1;
  theme: ThemeName;
  muted: boolean;
  seenCover: boolean;
  days: Record<string, DaySave>;
  stats: Stats;
}

export const STORAGE_KEY = 'subsheet:v1';

export const defaultSave = (): SaveV1 => ({ v: 1, theme: 'paper', muted: false, seenCover: false, days: {}, stats: emptyStats() });

export function loadSave(storage: Pick<Storage, 'getItem'> | null = safeStorage()): SaveV1 {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return defaultSave();
    const parsed = JSON.parse(raw) as Partial<SaveV1>;
    if (parsed.v !== 1) return defaultSave();
    const base = defaultSave();
    return {
      ...base,
      ...parsed,
      theme: parsed.theme === 'club' ? 'club' : 'paper',
      days: parsed.days ?? {},
      stats: { ...base.stats, ...(parsed.stats ?? {}) },
    };
  } catch {
    return defaultSave();
  }
}

export function writeSave(save: SaveV1, storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    /* private mode or quota: the game still plays, it just will not persist */
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
