/** Session maths and the share card: pure functions over the locked rounds. */
import { MOVE_BY_ID, tierRank } from '../core/moves';
import { buildReharmLabFallbackUrl, buildReharmLabUrl, labPayloadFor, labSlugForMove } from '../core/lab';
import type {
  BarSubmission, DailyPuzzle, DailySessionResult, MoveId, MoveTier, RoundScoreBreakdown, SharePayload,
} from '../core/types';
import { MAX_SESSION_POINTS } from '../core/types';

export interface LockedRound {
  submission: BarSubmission;
  score: RoundScoreBreakdown;
}
export type Locks = Partial<Record<number, LockedRound>>;

export const TIER_EMOJI: Record<MoveTier | 'none', string> = { none: '⬜', common: '🟩', smooth: '🟦', spicy: '🟧', master: '🟪' };

export const lockedCount = (locks: Locks): number => [1, 2, 3, 4, 5].filter((r) => locks[r]).length;
export const isComplete = (locks: Locks): boolean => lockedCount(locks) === 5;
export const liveTotal = (locks: Locks): number => [1, 2, 3, 4, 5].reduce((s, r) => s + (locks[r]?.score.total ?? 0), 0);

/** The finished session. Call only when all five rounds are locked. */
export function buildSessionResult(puzzle: DailyPuzzle, locks: Locks, completedAt: number): DailySessionResult {
  const rounds = ([1, 2, 3, 4, 5] as const).map((r) => ({ round: r, submission: locks[r]!.submission, score: locks[r]!.score }));
  let best = rounds[0]!;
  for (const r of rounds) if (r.score.total > best.score.total) best = r;
  const moveIds: MoveId[] = [];
  for (const r of rounds) {
    const id = r.score.classification.moveId;
    if (id !== 'none' && !moveIds.includes(id)) moveIds.push(id);
  }
  return {
    puzzleNumber: puzzle.puzzleNumber,
    dateKey: puzzle.dateKey,
    rounds,
    total: rounds.reduce((s, r) => s + r.score.total, 0),
    bestRound: best.round,
    moveIds,
    completedAt,
  };
}

/** Spoiler-free card: tiers and move names, never chord names. A split round gets a half marker. */
export function buildSharePayload(puzzle: DailyPuzzle, result: DailySessionResult, url: string): SharePayload {
  const roundTiers = result.rounds.map((r) => r.score.classification.tier) as SharePayload['roundTiers'];
  const cells = result.rounds
    .map((r) => `R${r.round} ${TIER_EMOJI[r.score.classification.tier]}${r.submission.mode === 'split' ? '½' : ''}`)
    .join(' · ');
  const names = result.moveIds.map((id) => MOVE_BY_ID[id].label).join(' · ');
  const lines = [
    `🎷 SUB SHEET #${puzzle.puzzleNumber} · "${puzzle.chart.title}" — ${result.total}/${MAX_SESSION_POINTS}`,
    cells,
    ...(names ? [`Moves: ${names}`] : []),
  ];
  return { puzzleNumber: puzzle.puzzleNumber, url, emojiCardText: lines.join('\n'), total: result.total, roundTiers, moveIds: result.moveIds };
}

/** The move to hand to Reharm Lab: the best-scoring named move (the later round wins a tie). */
export function winningMove(result: DailySessionResult): MoveId | undefined {
  let best: { id: MoveId; total: number; tier: number } | undefined;
  for (const r of result.rounds) {
    const id = r.score.classification.moveId;
    if (id === 'none') continue;
    const cand = { id, total: r.score.total, tier: tierRank(r.score.classification.tier) };
    if (!best || cand.total > best.total || (cand.total === best.total && cand.tier >= best.tier)) best = cand;
  }
  return best?.id;
}

/**
 * "Remix in Reharm Lab": the full deep link (bundled tune, key, tempo, winning move) once Lab ships L1 to L3
 * (`live`), else the degraded `?move=<slug>&from=reharm` link that works against today's Lab.
 */
export function labBridgeUrl(puzzle: DailyPuzzle, result: DailySessionResult | null, live: boolean, base?: string): string {
  const move = result ? winningMove(result) : undefined;
  if (live) return buildReharmLabUrl(labPayloadFor(puzzle.chart, move, 3), base);
  return buildReharmLabFallbackUrl(move ? labSlugForMove(move) : undefined, base, 'reharm');
}

/** Link a friend opens to play the same puzzle. */
export const shareUrlFor = (origin: string, pathname: string, puzzleNumber: number): string => `${origin}${pathname}?puzzle=${puzzleNumber}`;
