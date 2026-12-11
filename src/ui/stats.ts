/** Player logbook: played count, daily streak, best score, score histogram and the moves seen. Pure. */
import { MOVE_IDS, type DailySessionResult, type MoveId } from '../core/types';

export interface Stats {
  played: number;
  streak: number;
  maxStreak: number;
  best: number;
  /** dateKey of the last daily session counted, for the streak. */
  lastDateKey: string | null;
  /** Sessions per bucket: 450-500, 350-449, 250-349, under 250. */
  histogram: [number, number, number, number];
  movesSeen: MoveId[];
}

export const HISTOGRAM_LABELS = ['450–500', '350–449', '250–349', '<250'] as const;

export const emptyStats = (): Stats => ({
  played: 0, streak: 0, maxStreak: 0, best: 0, lastDateKey: null, histogram: [0, 0, 0, 0], movesSeen: [],
});

export const bucketFor = (total: number): 0 | 1 | 2 | 3 => (total >= 450 ? 0 : total >= 350 ? 1 : total >= 250 ? 2 : 3);

const dayNumber = (dateKey: string): number => Math.floor(Date.parse(`${dateKey}T00:00:00Z`) / 86_400_000);

/** Fold one finished DAILY session into the stats (practice and shared puzzles are not recorded). */
export function recordSession(stats: Stats, result: DailySessionResult): Stats {
  const next: Stats = { ...stats, histogram: [...stats.histogram] as Stats['histogram'], movesSeen: [...stats.movesSeen] };
  next.played += 1;
  next.best = Math.max(next.best, result.total);
  next.histogram[bucketFor(result.total)] += 1;
  for (const id of result.moveIds) if (!next.movesSeen.includes(id)) next.movesSeen.push(id);
  if (stats.lastDateKey === null) next.streak = 1;
  else {
    const gap = dayNumber(result.dateKey) - dayNumber(stats.lastDateKey);
    next.streak = gap === 1 ? stats.streak + 1 : gap === 0 ? Math.max(1, stats.streak) : 1;
  }
  next.maxStreak = Math.max(next.maxStreak, next.streak);
  next.lastDateKey = result.dateKey;
  return next;
}

export const movesProgress = (stats: Stats): string => `${stats.movesSeen.length}/${MOVE_IDS.length}`;
