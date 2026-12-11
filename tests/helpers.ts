import sample from '../docs/sample-puzzle-1.json';
import { parseChord } from '../src/core/chord';
import type { BarSubmission, Chord, DailyPuzzle, LeadSheetChart, MelodyNote, SubSheetRound } from '../src/core/types';

/** The hand-checked sample puzzle (SUB SHEET #1 "Porch Light"). */
export const PUZZLE = sample as unknown as DailyPuzzle;

export const ch = (symbol: string): Chord => {
  const c = parseChord(symbol);
  if (!c) throw new Error(`test chord "${symbol}" does not parse`);
  return c;
};

export const single = (symbol: string): BarSubmission => ({ mode: 'single', chord: ch(symbol) });
export const split = (first: string, second: string): BarSubmission => ({ mode: 'split', firstHalf: ch(first), secondHalf: ch(second) });

/** Parse "Dm7 | G7" or "Bb7" into a submission. */
export const sub = (text: string): BarSubmission => {
  const parts = text.split('|').map((s) => s.trim());
  return parts.length === 2 ? split(parts[0]!, parts[1]!) : single(parts[0]!);
};

export const key = (tonic = 'C') => ({ key: { tonic, mode: 'major' as const } });

/** A synthetic round around an original chord and the next original chord, for classification tests. */
export const roundOf = (original: string, next: string, modes: SubSheetRound['allowedModes'] = ['single', 'split']): SubSheetRound => ({
  index: 1, slot: 'tonic', label: 'test', targetBar: 1, allowedModes: modes, prevChord: null,
  originalChord: ch(original), nextChord: ch(next), featuredMoves: [],
});

/** The sample chart with a custom melody for bar 1, so legality can be tested on exact notes. */
export const chartWithBar1 = (notes: Omit<MelodyNote, 'id' | 'bar'>[]): LeadSheetChart => ({
  ...PUZZLE.chart,
  melody: notes.map((n, i) => ({ ...n, id: `t${i + 1}`, bar: 1 })),
});

export const sampleRound = (n: 1 | 2 | 3 | 4 | 5): SubSheetRound => PUZZLE.rounds[n - 1]!;
