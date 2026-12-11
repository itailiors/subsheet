/**
 * Round scoring (docs/STEP1_SPEC.md §2.3), 0 to 100:
 *   none            -> 0
 *   otherwise       -> min(100, rarityBase + melodyColorBonus (0-10) + voiceLeadingBonus (0-10))
 *
 * The voice-leading bonus was widened from 0-5 to 0-10 (Step 3 review): it now leans on stepwise bass motion
 * and on guide tones that hold or move by step, so a resolving cadence outscores a leap.
 */
import { type ChordInfo, analyzeChord, guideTonesOf } from './chord';
import { classifyMove } from './classify';
import { checkedPairs, barNotes, notePc, validateSubmission } from './legality';
import { MOVE_BY_ID } from './moves';
import { mod12, pcDistance, pcName } from './pitch';
import {
  type BarSubmission, type LeadSheetChart, MAX_MELODY_COLOR_BONUS, MAX_ROUND_POINTS, MAX_VOICE_LEADING_BONUS,
  type MelodyHighlight, type RoundScoreBreakdown, type SubSheetRound, type ValidationResult,
} from './types';

// ---------------------------------------------------------------------------
// Melody colour (REHARM's table, verbatim)
// ---------------------------------------------------------------------------

/** Colour value (0..5) of a melody pitch class over a chord: roots are plain, upper extensions are lush. */
export function colorPoints(c: ChordInfo, melodyPc: number): number {
  const rel = mod12(melodyPc - c.root);
  const dom = c.dominant;
  const body = (semis: number) => c.intervals.has(semis);
  switch (rel) {
    case 0: return 0;
    case 1: return dom ? 4 : 0;
    case 2: return body(2) ? 2.5 : 4;
    case 3: return body(3) ? 2 : dom ? 4 : 0;
    case 4: return 2;
    case 5: return body(5) ? 2 : 3.5;
    case 6: return body(6) ? 2 : 5;
    case 7: return 1;
    case 8: return body(8) ? 2.5 : dom ? 4 : 3;
    case 9: return body(9) ? 3 : 4;
    case 10: return 3;
    default: return 3;
  }
}

/** "3rd", "7th", "9th", "#11", "b9" ... what a melody pitch is over a chord. */
export function intervalRole(c: ChordInfo, melodyPc: number): string {
  const rel = mod12(melodyPc - c.root);
  const body = (semis: number) => c.intervals.has(semis);
  switch (rel) {
    case 0: return 'root';
    case 1: return 'b9';
    case 2: return '9th';
    case 3: return body(3) ? '3rd' : '#9';
    case 4: return '3rd';
    case 5: return body(5) ? '4th' : '11th';
    case 6: return body(6) ? 'b5' : '#11';
    case 7: return '5th';
    case 8: return body(8) ? '#5' : 'b13';
    case 9: return body(9) ? '6th' : '13th';
    default: return '7th';
  }
}

function melodyColor(pairs: ReturnType<typeof checkedPairs>): { bonus: number; highlights: MelodyHighlight[] } {
  // A sustained note counts once, against its onset chord.
  const onsets = pairs.filter((p) => !p.spans);
  if (onsets.length === 0) return { bonus: 0, highlights: [] };
  const scored = onsets.map((p) => ({ p, points: colorPoints(p.chord, notePc(p.note)) }));
  const avg = scored.reduce((s, x) => s + x.points, 0) / scored.length;
  const bonus = Math.round(MAX_MELODY_COLOR_BONUS * Math.min(1, avg / 4.4));
  const highlights = scored
    .filter((x) => x.points > 0)
    .sort((a, b) => b.points - a.points)
    .map(({ p, points }) => ({
      noteId: p.note.id,
      pitch: p.note.pitch,
      chordSymbol: p.chord.chord.symbol,
      role: intervalRole(p.chord, notePc(p.note)),
      points,
    }));
  return { bonus, highlights };
}

// ---------------------------------------------------------------------------
// Voice leading (widened to 0-10)
// ---------------------------------------------------------------------------

/** Bass-motion points by semitone distance 0..6 (REHARM's BASS_STEP_POINTS): steps and fifths good, tritone poor. */
const BASS_STEP_POINTS = [2.4, 6, 5.8, 4.4, 4, 4.6, 1];
/** How well a guide tone is kept by distance (in semitones) to the nearest tone of the next chord. */
const GUIDE_CLOSENESS = [1, 0.85, 0.55, 0.25, 0, 0, 0];

/** Weights of one transition: stepwise/strong bass, shared tones, guide tones that hold or step. */
export const VOICE_LEADING_WEIGHTS = { bass: 0.4, retention: 0.2, guide: 0.4 } as const;
/** Mean-smoothness window mapped to 0..max (calibrated on the legal-move distribution; see tests/voiceleading). */
export const VOICE_LEADING_WINDOW = { lo: 0.62, hi: 0.84 } as const;

function transitionSmoothness(a: ChordInfo, b: ChordInfo): number {
  const bass = BASS_STEP_POINTS[pcDistance(a.bass, b.bass)]! / 6;
  const shared = [...a.pcs].filter((p) => b.pcs.has(p)).length;
  const retention = shared / Math.min(a.pcs.size, b.pcs.size);
  const guides = guideTonesOf(a);
  const guide = guides.length === 0
    ? 0.5
    : guides.reduce((s, g) => s + GUIDE_CLOSENESS[Math.min(...[...b.pcs].map((p) => pcDistance(g, p)))]!, 0) / guides.length;
  const w = VOICE_LEADING_WEIGHTS;
  return w.bass * bass + w.retention * retention + w.guide * guide;
}

/** Mean smoothness (0..1) of the transitions in `[X, N]` (single) or `[F, S, N]` (split). */
export function chainSmoothness(chain: readonly ChordInfo[]): number {
  let sum = 0;
  for (let i = 0; i < chain.length - 1; i++) sum += transitionSmoothness(chain[i]!, chain[i + 1]!);
  return sum / (chain.length - 1);
}

/** 0..MAX_VOICE_LEADING_BONUS for the chain `[X, N]` (single) or `[F, S, N]` (split). */
export function voiceLeadingBonus(chain: readonly ChordInfo[]): number {
  const mean = chainSmoothness(chain);
  const { lo, hi } = VOICE_LEADING_WINDOW;
  return Math.round(MAX_VOICE_LEADING_BONUS * Math.max(0, Math.min(1, (mean - lo) / (hi - lo))));
}

// ---------------------------------------------------------------------------
// Round score
// ---------------------------------------------------------------------------

export class IllegalSubmissionError extends Error {
  constructor(readonly validation: Extract<ValidationResult, { legal: false }>) {
    super(validation.message);
    this.name = 'IllegalSubmissionError';
  }
}

/**
 * Score a LEGAL submission. Throws `IllegalSubmissionError` when it is not legal: illegal submissions cannot be
 * locked and have no score. Use `evaluateSubmission` to get either outcome without a throw.
 */
export function scoreSubmission(chart: LeadSheetChart, round: SubSheetRound, submission: BarSubmission): RoundScoreBreakdown {
  const validation = validateSubmission(chart, round, submission);
  if (!validation.legal) throw new IllegalSubmissionError(validation);

  const classification = classifyMove(chart, round, submission);
  const chords = (submission.mode === 'single' ? [submission.chord] : [submission.firstHalf, submission.secondHalf]).map(analyzeChord);
  const next = analyzeChord(round.nextChord);
  const chain = [...chords, next];
  const bassPath = chain.map((c) => pcName(c.bass));

  if (classification.moveId === 'none') {
    return { round: round.index, classification, rarityBase: 0, melodyColorBonus: 0, voiceLeadingBonus: 0, total: 0, clamped: false, highlights: [], bassPath };
  }
  const { bonus: color, highlights } = melodyColor(checkedPairs(barNotes(chart, round.targetBar), chords, next));
  const vl = voiceLeadingBonus(chain);
  const rarityBase = MOVE_BY_ID[classification.moveId].basePoints;
  const raw = rarityBase + color + vl;
  return {
    round: round.index,
    classification,
    rarityBase,
    melodyColorBonus: color,
    voiceLeadingBonus: vl,
    total: Math.min(MAX_ROUND_POINTS, raw),
    clamped: raw > MAX_ROUND_POINTS,
    highlights,
    bassPath,
  };
}

export type Evaluation =
  | { legal: true; validation: Extract<ValidationResult, { legal: true }>; score: RoundScoreBreakdown }
  | { legal: false; validation: Extract<ValidationResult, { legal: false }> };

/** Validate, then score when legal. Never throws for an illegal submission. */
export function evaluateSubmission(chart: LeadSheetChart, round: SubSheetRound, submission: BarSubmission): Evaluation {
  const validation = validateSubmission(chart, round, submission);
  if (!validation.legal) return { legal: false, validation };
  return { legal: true, validation, score: scoreSubmission(chart, round, submission) };
}
