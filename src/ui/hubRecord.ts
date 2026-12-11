/** Reharm Daily hub record (`daily:v1:subsheet`). Pure builder plus a guarded writer; the hub only reads it. */
import { MAX_SESSION_POINTS } from '../core/types';
import type { DailyPuzzle } from '../core/types';
import { lockedCount, liveTotal, type Locks } from './session';
import type { Stats } from './stats';

export const HUB_KEY = 'daily:v1:subsheet';
export const HUB_URL = 'https://itailiors.github.io/reharm-daily/';

export interface HubRecord {
  v: 1;
  gameId: 'subsheet';
  dateKey: string;
  puzzleNo: number;
  status: 'new' | 'in_progress' | 'done';
  score: number | null;
  scoreLabel: string;
  streak: number;
  bestScore: number | null;
  playedCount: number;
  progressLabel?: string;
  shareText?: string;
  updatedAt: number;
}

export function buildHubRecord(puzzle: DailyPuzzle, locks: Locks, stats: Stats, now: number = Date.now()): HubRecord {
  const n = lockedCount(locks);
  const total = liveTotal(locks);
  const base = {
    v: 1 as const,
    gameId: 'subsheet' as const,
    dateKey: puzzle.dateKey,
    puzzleNo: puzzle.puzzleNumber,
    streak: stats.streak,
    bestScore: stats.best > 0 ? stats.best : null,
    playedCount: stats.played,
    updatedAt: now,
  };
  if (n === 5) {
    return {
      ...base,
      status: 'done',
      score: total,
      scoreLabel: `${total}/${MAX_SESSION_POINTS}`,
      progressLabel: '5/5 bars',
      shareText: `🎹 SUB SHEET #${puzzle.puzzleNumber}: ${total}/${MAX_SESSION_POINTS}`,
    };
  }
  if (n === 0) return { ...base, status: 'new', score: null, scoreLabel: '' };
  return { ...base, status: 'in_progress', score: null, scoreLabel: `${n}/5 bars · ${total} pts`, progressLabel: `${n}/5 bars` };
}

/** A finished day never regresses; a different day is only replaced by real progress. */
export function shouldReplace(prev: Partial<HubRecord> | null, next: HubRecord): boolean {
  if (next.status === 'done') return true;
  if (!prev || prev.dateKey !== next.dateKey) return next.status === 'in_progress';
  if (prev.status === 'done') return false;
  if (next.status === 'new') return prev.puzzleNo === next.puzzleNo;
  return true;
}

/** Daily puzzle only (never a ?puzzle= replay). Storage errors are swallowed: the game works without the hub. */
export function writeHubRecord(next: HubRecord, storage: Pick<Storage, 'getItem' | 'setItem'> | null = safeStorage()): void {
  try {
    const raw = storage?.getItem(HUB_KEY);
    const prev = raw ? (JSON.parse(raw) as Partial<HubRecord> | null) : null;
    if (shouldReplace(prev, next)) storage?.setItem(HUB_KEY, JSON.stringify(next));
  } catch {
    /* storage blocked */
  }
}

function safeStorage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
