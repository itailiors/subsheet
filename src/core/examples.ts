/**
 * Example-move solver: enumerates the legal, named substitutions for a round and ranks a few for the post-round
 * "See Other Moves" peek (smooth to master). Also the engine behind the chart-bank "no dead-end round" check.
 */
import { makeChord, sameChord } from './chord';
import { matchMoves } from './classify';
import { MOVE_BY_ID, tierRank } from './moves';
import { NOTE_NAMES, SHARP_NAMES } from './pitch';
import { scoreSubmission } from './score';
import { validateSubmission } from './legality';
import type {
  BarSubmission, Chord, ChordAlteration, ChordQuality, LeadSheetChart, MoveId, MoveTier, RoundScoreBreakdown, SubSheetRound,
} from './types';

export interface ExampleMove {
  submission: BarSubmission;
  moveId: MoveId;
  tier: MoveTier;
  label: string;
  total: number;
  score: RoundScoreBreakdown;
}

const SHARP_TONICS = new Set(['G', 'D', 'A', 'E', 'B', 'F#', 'C#']);
/** Root names for candidate chords, spelled to match the chart's key. */
const rootNames = (tonic: string): readonly string[] => (SHARP_TONICS.has(tonic) ? SHARP_NAMES : NOTE_NAMES);

const SINGLE_QUALITIES: ChordQuality[] = ['maj', 'm', 'maj7', '6', '7', 'm7', 'm6', 'mMaj7', 'm7b5', 'dim7', '7sus4', 'aug'];
const FIRST_HALF_QUALITIES: ChordQuality[] = ['m7', 'm7b5', 'maj7', '7', 'maj'];
const SECOND_HALF_QUALITIES: ChordQuality[] = ['7', 'dim7'];
const ALTERATIONS: ChordAlteration[] = ['b9', '#9', '#11', 'b13', '#5'];

/** Every submission worth trying for a round: plain qualities on all 12 roots, the original with one added tension, and splits. */
export function candidateSubmissions(chart: LeadSheetChart, round: SubSheetRound): BarSubmission[] {
  const names = rootNames(chart.key.tonic);
  const out: BarSubmission[] = [];
  const seen = new Set<string>();
  const push = (s: BarSubmission, key: string) => {
    if (!seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  };
  const O = round.originalChord;
  if (round.allowedModes.includes('single')) {
    const chords: Chord[] = [];
    for (const root of names) for (const q of SINGLE_QUALITIES) chords.push(makeChord(root, q));
    for (const alt of ALTERATIONS) {
      if (!O.alterations.includes(alt)) {
        chords.push(makeChord(O.root, O.quality, { extensions: O.extensions, alterations: [...O.alterations, alt], bass: O.bass }));
      }
    }
    for (const c of chords) push({ mode: 'single', chord: c }, `s:${c.symbol}`);
  }
  if (round.allowedModes.includes('split')) {
    const firsts: Chord[] = [O];
    for (const root of names) for (const q of FIRST_HALF_QUALITIES) firsts.push(makeChord(root, q));
    const seconds: Chord[] = [];
    for (const root of names) for (const q of SECOND_HALF_QUALITIES) seconds.push(makeChord(root, q));
    for (const f of firsts) {
      for (const s of seconds) if (!sameChord(f, s)) push({ mode: 'split', firstHalf: f, secondHalf: s }, `p:${f.symbol}|${s.symbol}`);
    }
  }
  return out;
}

/** Every legal submission that plays a named move (rank 1 of its match list), scored. Order: candidate order. */
export function enumerateLegalMoves(chart: LeadSheetChart, round: SubSheetRound): ExampleMove[] {
  const out: ExampleMove[] = [];
  for (const submission of candidateSubmissions(chart, round)) {
    const hits = matchMoves(chart.key, round.originalChord, round.nextChord, submission);
    if (hits.length === 0) continue;
    if (!validateSubmission(chart, round, submission).legal) continue;
    const score = scoreSubmission(chart, round, submission);
    const def = MOVE_BY_ID[hits[0]!];
    out.push({ submission, moveId: def.moveId, tier: def.tier, label: def.label, total: score.total, score });
  }
  return out;
}

const complexity = (s: BarSubmission): number => {
  const cs = s.mode === 'single' ? [s.chord] : [s.firstHalf, s.secondHalf];
  return cs.reduce((n, c) => n + c.alterations.length + c.extensions.length + (c.bass ? 1 : 0), 0);
};
const submissionKey = (s: BarSubmission): string =>
  s.mode === 'single' ? s.chord.symbol : `${s.firstHalf.symbol} | ${s.secondHalf.symbol}`;

export interface ExampleOptions {
  /** Most examples to return (default 6). */
  limit?: number;
  /** Lowest tier shown (default "smooth": the peek is about moves beyond the obvious ones). */
  minTier?: MoveTier;
  /** Skip the moves the player already landed. */
  exclude?: readonly MoveId[];
}

/**
 * A short, ranked sample for "See Other Moves": the best-scoring legal chord for each move the round allows
 * (plain spellings preferred on ties), ordered smooth to master, then by score. Deterministic.
 */
export function findExampleMoves(chart: LeadSheetChart, round: SubSheetRound, opts: ExampleOptions = {}): ExampleMove[] {
  const { limit = 6, minTier = 'smooth', exclude = [] } = opts;
  const best = new Map<MoveId, ExampleMove>();
  for (const m of enumerateLegalMoves(chart, round)) {
    if (tierRank(m.tier) < tierRank(minTier) || exclude.includes(m.moveId)) continue;
    const cur = best.get(m.moveId);
    const better = !cur ||
      m.total > cur.total ||
      (m.total === cur.total && (complexity(m.submission) < complexity(cur.submission) ||
        (complexity(m.submission) === complexity(cur.submission) && submissionKey(m.submission) < submissionKey(cur.submission))));
    if (better) best.set(m.moveId, m);
  }
  return [...best.values()]
    .sort((a, b) => tierRank(a.tier) - tierRank(b.tier) || a.total - b.total || (a.moveId < b.moveId ? -1 : 1))
    .slice(0, limit);
}
