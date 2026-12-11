/** Chart transposition for the daily key rotation. Pure; the authored chart is never mutated. */
import { transposeChord } from './chord';
import { NOTE_NAMES, SHARP_NAMES, mod12, parseMidi, parsePitchClass } from './pitch';
import type { LeadSheetChart } from './types';

/** Keys a daily chart can land in (no F#/Gb: six accidentals either way). */
export const DAILY_KEYS: readonly { tonic: string; semis: number; sharps: boolean }[] = [
  { tonic: 'C', semis: 0, sharps: false },
  { tonic: 'Db', semis: 1, sharps: false },
  { tonic: 'D', semis: 2, sharps: true },
  { tonic: 'Eb', semis: 3, sharps: false },
  { tonic: 'E', semis: 4, sharps: true },
  { tonic: 'F', semis: 5, sharps: false },
  { tonic: 'G', semis: 7, sharps: true },
  { tonic: 'Ab', semis: 8, sharps: false },
  { tonic: 'A', semis: 9, sharps: true },
  { tonic: 'Bb', semis: 10, sharps: false },
  { tonic: 'B', semis: 11, sharps: true },
];

/** Move a chart up by `semis` (0..11 pitch classes; the melody takes the shorter way, so it moves at most 6 semitones). */
export function transposeChart(chart: LeadSheetChart, semis: number, sharps: boolean): LeadSheetChart {
  const pcs = mod12(semis);
  const shift = pcs > 6 ? pcs - 12 : pcs;
  const tonicPc = mod12((parsePitchClass(chart.key.tonic) ?? 0) + pcs);
  return {
    ...chart,
    key: { ...chart.key, tonic: (sharps ? SHARP_NAMES : NOTE_NAMES)[tonicPc]! },
    bars: chart.bars.map((b) => ({ bar: b.bar, chord: transposeChord(b.chord, pcs, sharps) })),
    melody: chart.melody.map((n) => {
      const midi = parseMidi(n.pitch);
      if (midi === null) throw new Error(`Bad pitch ${n.pitch}`);
      const names = sharps ? SHARP_NAMES : NOTE_NAMES;
      const m = midi + shift;
      return { ...n, pitch: `${names[mod12(m)]}${Math.floor(m / 12) - 1}` };
    }),
  };
}
