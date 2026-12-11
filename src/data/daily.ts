/**
 * Deterministic daily selection. The puzzle number counts UTC calendar days from the epoch (puzzle #1 =
 * 2026-12-07, "Porch Light"), the chart comes from a seeded shuffle of the bank (every chart once per cycle, no chart
 * two days running), and the key comes from its own seeded shuffle of 11 keys, so a chart returns in a new key.
 * Same date, same puzzle, on every device.
 */
import type { DailyPuzzle } from '../core/types';
import { buildRounds } from '../core/rounds';
import { DAILY_KEYS, transposeChart } from '../core/transpose';
import { CHART_BANK, PORCH_LIGHT } from './charts';

export const SUBSHEET_EPOCH_ISO = '2026-12-07';
const DAY_MS = 86_400_000;
const EPOCH_MS = Date.parse(`${SUBSHEET_EPOCH_ISO}T00:00:00Z`);

/** mulberry32 PRNG (same generator as REHARM's puzzle bank). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function permutation(seed: number, items: readonly number[]): number[] {
  const rand = mulberry32(seed);
  const perm = [...items];
  for (let i = perm.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [perm[i], perm[j]] = [perm[j]!, perm[i]!];
  }
  return perm;
}

const range = (n: number, from = 0): number[] => Array.from({ length: n }, (_, i) => from + i);

/**
 * Index into `size` items for the m-th pick (m from 0), each item once per cycle in a seeded order; the first item
 * of a cycle is never the last item of the one before. `first` lets the opening cycle cover only a subset.
 */
function cycleIndex(m: number, size: number, seed: number, firstCycle: readonly number[] = range(size)): number {
  if (m < firstCycle.length) return permutation(seed, firstCycle)[m]!;
  const k = m - firstCycle.length;
  const cycle = Math.floor(k / size);
  const pos = k % size;
  const perm = permutation(seed + 7919 * (cycle + 1), range(size));
  const prev = cycle === 0 ? permutation(seed, firstCycle) : permutation(seed + 7919 * cycle, range(size));
  if (size > 1 && perm[0] === prev[prev.length - 1]) [perm[0], perm[1]] = [perm[1]!, perm[0]!];
  return perm[pos]!;
}

const BANK_SEED = 0x5eed;
const KEY_SEED = 0x6b65;

/** Bank index for a puzzle number: #1 is Porch Light, then every other chart once, then full shuffled cycles. */
export function bankIndexFor(puzzleNumber: number, bankSize = CHART_BANK.length): number {
  const n0 = Math.max(1, Math.floor(puzzleNumber)) - 1;
  if (n0 === 0) return 0;
  return cycleIndex(n0 - 1, bankSize, BANK_SEED, range(bankSize - 1, 1));
}

/** Key for a puzzle number: #1 is C (the authored key), then seeded cycles through the 11 daily keys. */
export function keyIndexFor(puzzleNumber: number): number {
  const n0 = Math.max(1, Math.floor(puzzleNumber)) - 1;
  if (n0 === 0) return 0;
  return cycleIndex(n0 - 1, DAILY_KEYS.length, KEY_SEED, range(DAILY_KEYS.length - 1, 1));
}

/** The puzzle number of a date, counting UTC days (puzzle #1 is the epoch day; earlier dates clamp to #1). */
export function puzzleNumberForDate(d: Date): number {
  const dayStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return Math.max(1, Math.floor((dayStart - EPOCH_MS) / DAY_MS) + 1);
}

/** UTC calendar date (YYYY-MM-DD) a puzzle number belongs to. */
export const dateKeyForPuzzle = (n: number): string => new Date(EPOCH_MS + (Math.max(1, Math.floor(n)) - 1) * DAY_MS).toISOString().slice(0, 10);

const cache = new Map<number, DailyPuzzle>();

export function getPuzzleByNumber(n: number): DailyPuzzle {
  const num = Math.max(1, Math.floor(n));
  let puzzle = cache.get(num);
  if (!puzzle) {
    const bank = CHART_BANK[bankIndexFor(num)]!;
    const key = DAILY_KEYS[keyIndexFor(num)]!;
    const chart = key.semis === 0 ? bank.chart : transposeChart(bank.chart, key.semis, key.sharps);
    const rounds = buildRounds(chart, bank.roundBars) as DailyPuzzle['rounds'];
    puzzle = {
      schema: 1,
      puzzleNumber: num,
      dateKey: dateKeyForPuzzle(num),
      chart,
      rounds,
      ...(bank.chart.chartId === PORCH_LIGHT.chart.chartId && key.semis === 0 ? { examples: PORCH_LIGHT.examples } : {}),
    };
    cache.set(num, puzzle);
  }
  return puzzle;
}

/** Today's puzzle (UTC), or the puzzle for any date. */
export const getDailyPuzzle = (date: Date = new Date()): DailyPuzzle => getPuzzleByNumber(puzzleNumberForDate(date));
