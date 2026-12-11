/** Builds the five rounds of a daily session from a chart and its five target bars (docs/STEP1_SPEC.md §2.1). */
import { analyzeChord } from './chord';
import { nextBarChord } from './legality';
import { mod12, parsePitchClass } from './pitch';
import type { LeadSheetChart, MoveId, RoundSlot, SubSheetRound, SubmissionMode } from './types';

/** Target bars for R1..R5: tonic, pre-dominant, dominant, modal, boss. */
export type RoundBars = [number, number, number, number, number];

const SLOTS: readonly { slot: RoundSlot; label: string; featured: MoveId[]; modes: SubmissionMode[] }[] = [
  { slot: 'tonic', label: 'R1 Tonic Sub', featured: ['relative-sub', 'chromatic-mediant'], modes: ['single', 'split'] },
  { slot: 'predominant', label: 'R2 Pre-Dominant Sub', featured: ['relative-sub', 'ii-v-split'], modes: ['single', 'split'] },
  { slot: 'dominant', label: 'R3 Dominant Sub', featured: ['tritone-sub', 'dim-v7'], modes: ['single', 'split'] },
  { slot: 'modal', label: 'R4 Modal/Deceptive Sub', featured: ['modal-interchange', 'secondary-dominant'], modes: ['single', 'split'] },
  { slot: 'boss', label: 'R5 Boss Split-Bar Turnaround', featured: ['ii-v-split', 'backdoor-dominant', 'coltrane-pivot'], modes: ['split'] },
];

export function buildRounds(chart: LeadSheetChart, roundBars: RoundBars): SubSheetRound[] {
  return roundBars.map((bar, i) => {
    const def = SLOTS[i]!;
    const idx = chart.bars.findIndex((b) => b.bar === bar);
    if (idx < 0) throw new Error(`${chart.chartId}: round ${i + 1} targets missing bar ${bar}`);
    return {
      index: (i + 1) as SubSheetRound['index'],
      slot: def.slot,
      label: def.label,
      targetBar: bar,
      allowedModes: [...def.modes],
      prevChord: idx === 0 ? null : chart.bars[idx - 1]!.chord,
      originalChord: chart.bars[idx]!.chord,
      nextChord: nextBarChord(chart, bar),
      featuredMoves: [...def.featured],
    };
  });
}

/**
 * Structural check of a round set against the slot table (a build-time check for authored charts):
 * R1 a tonic bar; R2 a ii or IV bar into a V; R3 and R5 a V7 into the tonic; R4 a non-tonic diatonic bar into a
 * diatonic chord; five distinct bars.
 */
export function roundSlotProblems(chart: LeadSheetChart, rounds: readonly SubSheetRound[]): string[] {
  const T = parsePitchClass(chart.key.tonic) ?? 0;
  const deg = (c: SubSheetRound['originalChord']) => mod12(analyzeChord(c).root - T);
  const diatonic = (c: SubSheetRound['originalChord']) => [...analyzeChord(c).core].every((p) => [0, 2, 4, 5, 7, 9, 11].includes(mod12(p - T)));
  const out: string[] = [];
  if (new Set(rounds.map((r) => r.targetBar)).size !== rounds.length) out.push('target bars are not distinct');
  const [r1, r2, r3, r4, r5] = rounds as [SubSheetRound, SubSheetRound, SubSheetRound, SubSheetRound, SubSheetRound];
  if (deg(r1.originalChord) !== 0) out.push('R1 is not a tonic bar');
  if (![2, 5].includes(deg(r2.originalChord)) || deg(r2.nextChord) !== 7) out.push('R2 is not a ii or IV into the V');
  for (const r of [r3, r5]) {
    const info = analyzeChord(r.originalChord);
    if (!(info.dominant && deg(r.originalChord) === 7 && deg(r.nextChord) === 0)) out.push(`${r.label} is not a V7 into the tonic`);
  }
  if (deg(r4.originalChord) === 0 || !diatonic(r4.originalChord) || !diatonic(r4.nextChord)) out.push('R4 is not a non-tonic diatonic bar into a diatonic chord');
  return out;
}
