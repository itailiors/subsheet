/**
 * Resolution-aware move classifier (docs/STEP1_SPEC.md §1.3 and §1.4). Detection reads structure (root + quality
 * family) and resolves against the ORIGINAL next chord `N`, never the player's own picks. Each rule carries the
 * anti-cheese guards from the spec; a submission gets the lowest-priority-number move it matches.
 */
import { type ChordInfo, analyzeChord, guideTonesOf } from './chord';
import { MOVE_BY_ID, MOVES, NO_MOVE } from './moves';
import { mod12, parsePitchClass, pcName } from './pitch';
import type {
  BarSubmission, Chord, KeyInfo, MoveClassification, MoveId, SubSheetRound,
} from './types';

const MAJOR_SCALE = new Set([0, 2, 4, 5, 7, 9, 11]);
const ALTERATIONS_THAT_COUNT = ['b9', '#9', '#11', 'b13', '#5'] as const;

interface Ctx {
  /** Tonic pitch class. */
  T: number;
  /** Original chord of the target bar. */
  O: ChordInfo;
  /** Next original chord. */
  N: ChordInfo;
}

const up = (a: ChordInfo, b: ChordInfo): number => mod12(b.root - a.root);
const isMaj = (c: ChordInfo): boolean => c.family === 'maj';
const isMinOrHd = (c: ChordInfo): boolean => c.family === 'min' || c.family === 'hd';
/** diatonic(X): root, 3rd, 5th and 7th all in the major scale of T. */
const diatonic = (T: number, c: ChordInfo): boolean => [...c.core].every((p) => MAJOR_SCALE.has(mod12(p - T)));

// ---------------------------------------------------------------------------
// 1-chord moves
// ---------------------------------------------------------------------------

function relativeSub({ T, O }: Ctx, X: ChordInfo): boolean {
  const okFamily = (c: ChordInfo) => isMaj(c) || isMinOrHd(c);
  if (!okFamily(O) || !okFamily(X) || !diatonic(T, X)) return false; // a dominant O is never relative-subbed
  const shared = [...O.core].filter((p) => X.core.has(p)).length;
  if (shared < 3) return false;
  if (isMaj(O)) return X.root === mod12(O.root - 3) || X.root === mod12(O.root + 4);
  return X.root === mod12(O.root + 3);
}

function secondaryDominant({ T, O, N }: Ctx, X: ChordInfo): boolean {
  if (!X.dominant || up(X, N) !== 5) return false;
  if (!diatonic(T, N) || N.root === T) return false; // V7 into I is the original function, not a secondary
  return !(O.dominant && O.root === X.root); // the same dominant, re-voiced, is not a new move
}

function alteredColor({ O }: Ctx, X: ChordInfo): boolean {
  if (X.root !== O.root || X.bass !== O.bass) return false;
  if (X.family !== O.family || (X.family !== 'dom' && X.family !== 'maj')) return false;
  return ALTERATIONS_THAT_COUNT.some((a) => X.chord.alterations.includes(a) && !O.chord.alterations.includes(a));
}

function modalInterchange({ T, O, N }: Ctx, X: ChordInfo): boolean {
  if (diatonic(T, X)) return false;
  const rel = mod12(X.root - T);
  const borrowed =
    (rel === 5 && X.family === 'min') ||
    (rel === 8 && X.family === 'maj') ||
    (rel === 10 && (X.family === 'dom' || X.family === 'maj')) ||
    (rel === 3 && X.family === 'maj') ||
    (rel === 2 && X.family === 'hd');
  if (!borrowed) return false;
  if (O.root !== T) return true;
  return rel === 10 && X.dominant && N.root === T; // bVII7 into the tonic is allowed anywhere
}

function dimV7({ N }: Ctx, X: ChordInfo): boolean {
  if (X.family !== 'dim') return false;
  const V = mod12(N.root + 7);
  return X.pcs.has(mod12(V + 4)) && X.pcs.has(mod12(V + 10));
}

function tritoneSub({ T, N }: Ctx, X: ChordInfo): boolean {
  return X.dominant && X.root === mod12(N.root + 1) && diatonic(T, N);
}

function chromaticMediant({ T, O }: Ctx, X: ChordInfo): boolean {
  return O.root === T && isMaj(O) && isMaj(X) && [3, 4, 8, 9].includes(up(O, X));
}

// ---------------------------------------------------------------------------
// 2-chord bar splits (beats 1-2 | beats 3-4)
// ---------------------------------------------------------------------------

/** F is a ii (minor or half-diminished) and S the dominant a fifth above it. */
const iiV = (F: ChordInfo, S: ChordInfo): boolean => isMinOrHd(F) && S.dominant && up(F, S) === 5;

function iiVSplit({ T, N }: Ctx, F: ChordInfo, S: ChordInfo): boolean {
  return iiV(F, S) && up(S, N) === 5 && diatonic(T, N);
}

function dimPassingSplit({ O, N }: Ctx, F: ChordInfo, S: ChordInfo): boolean {
  return F.root === O.root && F.family === O.family && S.family === 'dim' &&
    S.root === mod12(F.root + 1) && N.root === mod12(S.root + 1);
}

function backdoor({ T, N }: Ctx, F: ChordInfo, S: ChordInfo): boolean {
  return iiV(F, S) && S.root === mod12(T + 10) && N.root === T;
}

function tritoneIiV({ N }: Ctx, F: ChordInfo, S: ChordInfo): boolean {
  return iiV(F, S) && N.root === mod12(S.root - 1);
}

function coltranePivot({ N }: Ctx, F: ChordInfo, S: ChordInfo): boolean {
  return isMaj(N) && isMaj(F) && F.root === mod12(N.root + 4) && S.dominant && S.root === mod12(N.root + 7);
}

type SingleRule = (ctx: Ctx, X: ChordInfo) => boolean;
type SplitRule = (ctx: Ctx, F: ChordInfo, S: ChordInfo) => boolean;

const SINGLE_RULES: Partial<Record<MoveId, SingleRule>> = {
  'relative-sub': relativeSub,
  'secondary-dominant': secondaryDominant,
  'altered-color': alteredColor,
  'modal-interchange': modalInterchange,
  'dim-v7': dimV7,
  'tritone-sub': tritoneSub,
  'chromatic-mediant': chromaticMediant,
};

const SPLIT_RULES: Partial<Record<MoveId, SplitRule>> = {
  'ii-v-split': iiVSplit,
  'dim-passing-split': dimPassingSplit,
  'backdoor-dominant': backdoor,
  'tritone-ii-v': tritoneIiV,
  'coltrane-pivot': coltranePivot,
};

const BY_PRIORITY = [...MOVES].sort((a, b) => a.priority - b.priority);

function tonicPc(key: KeyInfo | string): number {
  const name = typeof key === 'string' ? key : key.tonic;
  const pc = parsePitchClass(name);
  if (pc === null) throw new Error(`Bad tonic "${name}"`);
  return pc;
}

/** Every move a submission matches, in priority order (first = the one that scores). A single only matches single moves. */
export function matchMoves(key: KeyInfo | string, original: Chord, next: Chord, submission: BarSubmission): MoveId[] {
  const ctx: Ctx = { T: tonicPc(key), O: analyzeChord(original), N: analyzeChord(next) };
  if (submission.mode === 'single') {
    const X = analyzeChord(submission.chord);
    return BY_PRIORITY.filter((m) => m.mode === 'single' && SINGLE_RULES[m.moveId]?.(ctx, X)).map((m) => m.moveId);
  }
  const F = analyzeChord(submission.firstHalf);
  const S = analyzeChord(submission.secondHalf);
  return BY_PRIORITY.filter((m) => m.mode === 'split' && SPLIT_RULES[m.moveId]?.(ctx, F, S)).map((m) => m.moveId);
}

/**
 * The guide tones the submission keeps. For tritone-sub, tritone-ii-v, dim-v7 (and the other moves that
 * resolve a dominant) the reference is the implied V of N; otherwise the original chord's 3rd and 7th.
 */
function guideTonesShared(moveId: MoveId | 'none', original: Chord, next: Chord, submission: BarSubmission): string[] {
  const O = analyzeChord(original);
  const N = analyzeChord(next);
  const viaV: MoveId[] = ['tritone-sub', 'tritone-ii-v', 'dim-v7', 'ii-v-split'];
  // V(N): its 3rd is N+11 and its 7th is N+5.
  const ref = moveId !== 'none' && viaV.includes(moveId) ? [mod12(N.root + 11), mod12(N.root + 5)] : guideTonesOf(O);
  const chords = submission.mode === 'single' ? [submission.chord] : [submission.firstHalf, submission.secondHalf];
  // "Kept" = sounded by some submitted chord (a swapped tritone-sub 3rd/7th, or a dim7's chord tones, count).
  const kept = new Set<number>();
  for (const c of chords) for (const p of analyzeChord(c).pcs) kept.add(p);
  return ref.filter((p) => kept.has(p)).map(pcName);
}

/** Name the move a submission plays, if any. Pure harmony: melody legality is checked separately. */
export function classifyMove(chart: { key: KeyInfo }, round: SubSheetRound, submission: BarSubmission): MoveClassification {
  const hits = matchMoves(chart.key, round.originalChord, round.nextChord, submission);
  const first = hits[0];
  if (first === undefined) {
    return {
      moveId: 'none', tier: 'none', label: NO_MOVE.label, explanation: NO_MOVE.explanation,
      guideTonesShared: guideTonesShared('none', round.originalChord, round.nextChord, submission),
      alsoMatched: [],
    };
  }
  const def = MOVE_BY_ID[first];
  return {
    moveId: first,
    tier: def.tier,
    label: def.label,
    explanation: def.explanation,
    guideTonesShared: guideTonesShared(first, round.originalChord, round.nextChord, submission),
    alsoMatched: hits.slice(1),
  };
}
