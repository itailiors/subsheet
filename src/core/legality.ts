/**
 * Melody legality (docs/STEP1_SPEC.md §2.2): REHARM's clash test extended with authored note weights,
 * half-bar assignment for splits, sustain-across-split, and the "a dominant b9 must resolve" guard.
 */
import { type ChordInfo, analyzeChord, chordProblem, hasInterval, sameChord } from './chord';
import { mod12, parseMidi, pcName } from './pitch';
import type {
  BarHalf, BarSubmission, Chord, LeadSheetChart, MelodyNote, RejectReason, SubSheetRound, ValidationResult,
} from './types';

export type ClashFound = { kind: 'minor-9th' | 'cross-relation' | 'unresolved-b9'; against: number };

/** True when a dominant resolves: its root is a fifth above or a half step above the next chord's root. */
export const resolvesDown = (c: ChordInfo, next: ChordInfo | null): boolean =>
  next !== null && [5, 11].includes(mod12(next.root - c.root));

/**
 * Harsh-clash test of one melody pitch class against a chord. `next` is the chord that follows `c`
 * (the second half for a first-half dominant, else the next bar's original chord).
 */
export function clashFor(c: ChordInfo, melodyPc: number, next: ChordInfo | null): ClashFound | null {
  const m = mod12(melodyPc);
  if (c.pcs.has(m)) return null;
  const rel = mod12(m - c.root);
  if (c.dominant && (rel === 1 || rel === 3 || rel === 8)) {
    if (rel === 1 && !resolvesDown(c, next)) return { kind: 'unresolved-b9', against: c.root };
    return null;
  }
  if (rel === 3 && hasInterval(c, 4) && !c.dominant) return { kind: 'cross-relation', against: mod12(c.root + 4) };
  if (rel === 10 && hasInterval(c, 11)) return { kind: 'cross-relation', against: mod12(c.root + 11) };
  for (const t of c.pcs) {
    if (mod12(m - t) === 1) return { kind: 'minor-9th', against: t };
  }
  return null;
}

export const notePc = (n: MelodyNote): number => {
  const midi = parseMidi(n.pitch);
  if (midi === null) throw new Error(`Bad melody pitch "${n.pitch}" (${n.id})`);
  return mod12(midi);
};

export const barNotes = (chart: LeadSheetChart, bar: number): MelodyNote[] =>
  chart.melody.filter((n) => n.bar === bar).sort((a, b) => a.beat - b.beat);

/** A checked note against the chord that sounds under it. `spans` marks the second half of a sustained note. */
export interface CheckedPair { note: MelodyNote; half: BarHalf; chord: ChordInfo; next: ChordInfo | null; spans: boolean }

/**
 * The (note, chord) pairs the legality test and the colour score look at, in time order.
 * Strong notes are checked; in a split a note starting exactly on beat 1 or 3 is checked whatever its weight, and a
 * checked first-half note still sounding after beat 3 is also checked against the second chord.
 */
export function checkedPairs(notes: readonly MelodyNote[], halves: readonly ChordInfo[], next: ChordInfo | null): CheckedPair[] {
  const split = halves.length === 2;
  const out: CheckedPair[] = [];
  for (const n of notes) {
    const boundary = split && (n.beat === 1 || n.beat === 3);
    if (n.weight !== 'strong' && !boundary) continue;
    const onset = split && n.beat >= 3 ? 1 : 0;
    const chord = halves[onset]!;
    const following = onset === halves.length - 1 ? next : halves[onset + 1]!;
    out.push({ note: n, half: split ? (onset === 0 ? 'first' : 'second') : 'whole', chord, next: following, spans: false });
    if (split && onset === 0 && n.beat + n.durationBeats > 3 + 1e-9) {
      out.push({ note: n, half: 'second', chord: halves[1]!, next, spans: true });
    }
  }
  return out;
}

const reject = (
  reason: RejectReason, half: BarHalf, message: string, offending?: Extract<ValidationResult, { legal: false }>['offending'],
): ValidationResult => (offending ? { legal: false, reason, half, message, offending } : { legal: false, reason, half, message });

const submissionChords = (s: BarSubmission): Chord[] => (s.mode === 'single' ? [s.chord] : [s.firstHalf, s.secondHalf]);

/** The chart's chord for the bar after `bar`, wrapping from the last bar to the first (charts loop). */
export const nextBarChord = (chart: LeadSheetChart, bar: number): Chord => {
  const i = chart.bars.findIndex((b) => b.bar === bar);
  return chart.bars[(i + 1) % chart.bars.length]!.chord;
};

function describeClash(kind: ClashFound['kind'], p: CheckedPair, against: number): string {
  const note = p.note.pitch;
  const chord = p.chord.chord.symbol;
  const where = `bar ${p.note.bar}, beat ${p.note.beat}`;
  switch (kind) {
    case 'minor-9th':
      return `${note} (${where}) is a minor 9th above ${pcName(against)} in ${chord}, so it rubs.`;
    case 'cross-relation':
      return `${note} (${where}) fights the ${pcName(against)} in ${chord}: natural and altered versions of the same note.`;
    case 'unresolved-b9':
      return `${note} (${where}) is the b9 of ${chord}, which only works when that dominant resolves down a fifth or a half step.`;
  }
}

/**
 * Is this submission legal against the target bar's melody? Illegal submissions cannot be locked and carry the
 * reason, the half of the bar, and the exact offending note.
 */
export function validateSubmission(chart: LeadSheetChart, round: SubSheetRound, submission: BarSubmission): ValidationResult {
  if (!round.allowedModes.includes(submission.mode)) {
    return reject('mode-not-allowed', 'whole', submission.mode === 'single'
      ? 'This round needs a split bar: two chords, one for beats 1–2 and one for beats 3–4.'
      : 'This round takes one chord for the whole bar.');
  }
  const chords = submissionChords(submission);
  for (const [i, c] of chords.entries()) {
    const problem = chordProblem(c);
    if (problem) {
      const half: BarHalf = chords.length === 1 ? 'whole' : i === 0 ? 'first' : 'second';
      return reject('unparseable-chord', half, problem);
    }
  }
  if (submission.mode === 'single') {
    if (sameChord(submission.chord, round.originalChord)) {
      return reject('unchanged', 'whole', `${submission.chord.symbol} is the chord already written here. Try a substitute.`);
    }
  } else if (sameChord(submission.firstHalf, submission.secondHalf)) {
    return reject('identical-halves', 'whole', 'Both halves are the same chord, so this is not a split. Change one of them.');
  }

  const halves = chords.map(analyzeChord);
  const next = analyzeChord(round.nextChord);
  const pairs = checkedPairs(barNotes(chart, round.targetBar), halves, next);
  for (const p of pairs) {
    const clash = clashFor(p.chord, notePc(p.note), p.next);
    if (!clash) continue;
    const reason: RejectReason = p.spans ? 'sustain-across-split' : clash.kind;
    const message = p.spans
      ? `${p.note.pitch} (bar ${p.note.bar}, beat ${p.note.beat}) starts in the first half and is still sounding when ${p.chord.chord.symbol} arrives, where it clashes.`
      : describeClash(clash.kind, p, clash.against);
    return reject(reason, p.half, message, {
      noteId: p.note.id,
      bar: p.note.bar,
      beat: p.note.beat,
      pitch: p.note.pitch,
      against: pcName(clash.against),
      chordSymbol: p.chord.chord.symbol,
    });
  }
  return { legal: true, checkedNotes: new Set(pairs.map((p) => p.note.id)).size };
}

/**
 * Authoring checks for a chart (also run at build time by the test suite):
 *  - every melody note has a parseable pitch inside a real bar, and weights follow the rule
 *    (passing only if shorter than a beat and not starting on beat 1 or 3);
 *  - notes do not run past their bar;
 *  - the chart's own chords are legal under their own melody (the original is always a solution).
 */
export function chartAuthoringProblems(chart: LeadSheetChart): string[] {
  const out: string[] = [];
  const bars = new Set(chart.bars.map((b) => b.bar));
  for (const n of chart.melody) {
    if (!bars.has(n.bar)) out.push(`${n.id}: bar ${n.bar} does not exist`);
    if (parseMidi(n.pitch) === null) out.push(`${n.id}: bad pitch ${n.pitch}`);
    if (n.beat < 1 || n.beat >= 5) out.push(`${n.id}: beat ${n.beat} is outside the bar`);
    if (n.beat + n.durationBeats > 5 + 1e-9) out.push(`${n.id}: runs past the bar line`);
    if (n.weight === 'passing' && (n.durationBeats >= 1 || n.beat === 1 || n.beat === 3)) {
      out.push(`${n.id}: a passing note must be shorter than a beat and off beats 1 and 3`);
    }
  }
  for (const b of chart.bars) {
    const halves = [analyzeChord(b.chord)];
    const next = analyzeChord(nextBarChord(chart, b.bar));
    const readable = barNotes(chart, b.bar).filter((n) => parseMidi(n.pitch) !== null);
    for (const p of checkedPairs(readable, halves, next)) {
      const clash = clashFor(p.chord, notePc(p.note), p.next);
      if (clash) out.push(`bar ${b.bar}: ${p.note.pitch} clashes with ${b.chord.symbol} (${clash.kind})`);
    }
  }
  return out;
}
