/**
 * Pure loop-position and chord-plan maths shared by the Tone.js transport, the visual-only clock and the UI.
 * No Tone.js and no DOM here, so everything is unit-testable in node.
 *
 * Time model: an 8-bar chart is 32 beats. A "half-bar slot" is 2 beats: slot 0 = beats 1-2, slot 1 = beats 3-4.
 * The scheduler reads the live ChartPlan at every slot, which is what makes Single <-> Split and Vanilla <-> Sub
 * switch mid-loop with no restart.
 */
import type { BarSubmission, BarHalf, Chord, LeadSheetChart } from '../core/types';
import { parseMidi } from '../core/pitch';

export const BARS = 8;
export const BEATS_PER_BAR = 4;
export const LOOP_BEATS = BARS * BEATS_PER_BAR;

/** What plays in one bar: one chord for the whole bar, or two chords on beats 1 and 3. */
export type BarPlan = { mode: 'single'; chord: Chord } | { mode: 'split'; first: Chord; second: Chord };
/** Eight entries, bar 1 first. */
export type ChartPlan = readonly BarPlan[];

/** The chart as written (Vanilla). */
export function vanillaPlan(chart: LeadSheetChart): BarPlan[] {
  return chart.bars.map((b) => ({ mode: 'single', chord: b.chord }));
}

/** The chart with some bars replaced by a submission (keys are 1-based bar numbers). */
export function reharmedPlan(chart: LeadSheetChart, subs: Readonly<Record<number, BarSubmission | undefined>>): BarPlan[] {
  return chart.bars.map((b) => {
    const s = subs[b.bar];
    if (!s) return { mode: 'single', chord: b.chord };
    return s.mode === 'single'
      ? { mode: 'single', chord: s.chord }
      : { mode: 'split', first: s.firstHalf, second: s.secondHalf };
  });
}

export interface SlotEvent {
  chord: Chord;
  /** Length in beats: 4 for a whole-bar chord, 2 for a half. */
  beats: number;
}

/**
 * The chord that STARTS at a half-bar slot, or null when nothing starts there (the second slot of a
 * single-chord bar just keeps ringing). `bar0` is 0-based, `slot` is 0 (beat 1) or 1 (beat 3).
 */
export function slotEvent(plan: ChartPlan, bar0: number, slot: 0 | 1): SlotEvent | null {
  const bp = plan[((bar0 % BARS) + BARS) % BARS];
  if (!bp) return null;
  if (bp.mode === 'single') return slot === 0 ? { chord: bp.chord, beats: 4 } : null;
  return { chord: slot === 0 ? bp.first : bp.second, beats: 2 };
}

/** Chord symbol sounding at a bar and beat (1-based beat, may be fractional). */
export function chordAt(plan: ChartPlan, bar: number, beat: number): Chord {
  const bp = plan[bar - 1]!;
  if (bp.mode === 'single') return bp.chord;
  return beat < 3 ? bp.first : bp.second;
}

/** Loop position in beats (0..32) to a 1-based bar and beat. */
export function barBeatAt(beatPos: number): { bar: number; beat: 1 | 2 | 3 | 4 } {
  const b = ((Math.floor(beatPos) % LOOP_BEATS) + LOOP_BEATS) % LOOP_BEATS;
  return { bar: Math.floor(b / BEATS_PER_BAR) + 1, beat: ((b % BEATS_PER_BAR) + 1) as 1 | 2 | 3 | 4 };
}

export const halfOfBeat = (beat: number): Exclude<BarHalf, 'whole'> => (beat < 3 ? 'first' : 'second');

export interface MelodyEvent {
  id: string;
  /** 0-based position in beats from the start of bar 1. */
  beatPos: number;
  durationBeats: number;
  midi: number;
  accent: boolean;
}

export function melodyEvents(chart: LeadSheetChart): MelodyEvent[] {
  const out: MelodyEvent[] = [];
  for (const n of chart.melody) {
    const midi = parseMidi(n.pitch);
    if (midi === null) continue;
    out.push({
      id: n.id,
      beatPos: (n.bar - 1) * BEATS_PER_BAR + (n.beat - 1),
      durationBeats: n.durationBeats,
      midi,
      accent: n.weight === 'strong',
    });
  }
  return out;
}

/** IDs of melody notes sounding at a loop position in beats. */
export function activeNoteIds(events: readonly MelodyEvent[], beatPos: number): string[] {
  return events.filter((e) => beatPos >= e.beatPos && beatPos < e.beatPos + e.durationBeats).map((e) => e.id);
}

export const secondsPerBeat = (bpm: number): number => 60 / bpm;

/** 0.5 s silent 8-bit mono WAV as a data URI, looped to lift iOS Safari into the media channel. */
export function makeSilentWavDataUri(sampleRate = 8000, seconds = 0.5): string {
  const samples = Math.max(1, Math.floor(sampleRate * seconds));
  const buf = new Uint8Array(44 + samples);
  const view = new DataView(buf.buffer);
  const str = (off: number, s: string) => { for (let i = 0; i < s.length; i++) buf[off + i] = s.charCodeAt(i); };
  str(0, 'RIFF');
  view.setUint32(4, 36 + samples, true);
  str(8, 'WAVE');
  str(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate, true);
  view.setUint16(32, 1, true);
  view.setUint16(34, 8, true);
  str(36, 'data');
  view.setUint32(40, samples, true);
  buf.fill(128, 44);
  let bin = '';
  for (let i = 0; i < buf.length; i++) bin += String.fromCharCode(buf[i]!);
  return `data:audio/wav;base64,${btoa(bin)}`;
}
