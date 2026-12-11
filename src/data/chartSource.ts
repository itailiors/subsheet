/**
 * Compact authoring format for the daily chart bank. A chart is eight whole-bar chords plus eight melody bars:
 *
 *   chords: "Cmaj7 Am7 Dm7 G7 Cmaj7 Fmaj7 G7 Cmaj7"
 *   melody: ["G5/2 E5/1 D5/.5 C5/.5", ...]      PITCH/BEATS per note, "r/1" is a rest, a trailing "!" accents a short note
 *
 * A note is "strong" when it lasts a beat or more, starts on beat 1 or 3, or is accented; otherwise "passing"
 * (docs/STEP1_SPEC.md §2.2). Bars must add up to four beats.
 */
import { parseChord } from '../core/chord';
import { parseMidi } from '../core/pitch';
import type { LeadSheetChart, MelodyNote } from '../core/types';
import type { RoundBars } from '../core/rounds';

export interface ChartSpec {
  title: string;
  /** Harmonic archetype, for the bank's own bookkeeping (not shown to players). */
  archetype: string;
  tempo: number;
  chords: string;
  melody: readonly string[];
  rounds: RoundBars;
}

/** A chart and the five bars its rounds target. */
export interface BankChart {
  chart: LeadSheetChart;
  roundBars: RoundBars;
  archetype: string;
}

export const chartIdFor = (n: number): string => `subsheet-${String(n).padStart(4, '0')}`;

function parseBar(text: string, bar: number): MelodyNote[] {
  const out: MelodyNote[] = [];
  let beat = 1;
  for (const token of text.trim().split(/\s+/)) {
    const m = /^([^/]+)\/(\d*\.?\d+)(!?)$/.exec(token);
    if (!m) throw new Error(`Bar ${bar}: bad token "${token}"`);
    const dur = Number(m[2]);
    if (m[1] !== 'r') {
      if (parseMidi(m[1]!) === null) throw new Error(`Bar ${bar}: bad pitch "${m[1]}"`);
      const strong = dur >= 1 || beat === 1 || beat === 3 || m[3] === '!';
      out.push({ id: `b${bar}n${out.length + 1}`, bar, beat, pitch: m[1]!, durationBeats: dur, weight: strong ? 'strong' : 'passing' });
    }
    beat += dur;
  }
  if (Math.abs(beat - 5) > 1e-9) throw new Error(`Bar ${bar} adds up to ${beat - 1} beats, expected 4`);
  return out;
}

export function compileChart(n: number, spec: ChartSpec, holder = 'Itai Lior', year = 2026): BankChart {
  const symbols = spec.chords.trim().split(/\s+/);
  if (symbols.length !== 8 || spec.melody.length !== 8) throw new Error(`${spec.title}: a chart is eight bars`);
  const chart: LeadSheetChart = {
    schema: 1,
    chartId: chartIdFor(n),
    title: spec.title,
    key: { tonic: 'C', mode: 'major' },
    meter: [4, 4],
    tempo: spec.tempo,
    bars: symbols.map((s, i) => {
      const chord = parseChord(s);
      if (!chord) throw new Error(`${spec.title}: bad chord "${s}"`);
      return { bar: i + 1, chord };
    }),
    melody: spec.melody.flatMap((b, i) => parseBar(b, i + 1)),
    rights: { kind: 'original', holder, year },
  };
  return { chart, roundBars: spec.rounds, archetype: spec.archetype };
}
