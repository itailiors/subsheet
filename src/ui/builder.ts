/** The 2-tap chord builder: pure state helpers behind the dock (Root + Quality + optional tension and slash bass). */
import { chordProblem, makeChord } from '../core/chord';
import type {
  BarSubmission, Chord, ChordAlteration, ChordExtension, ChordQuality, SubmissionMode,
} from '../core/types';
import { NOTE_NAMES, SHARP_NAMES } from '../core/pitch';

export interface ChordDraft {
  root: string;
  quality: ChordQuality;
  extensions: ChordExtension[];
  alterations: ChordAlteration[];
  /** Slash bass; '' = the root. */
  bass: string;
}

export const QUALITIES_MAIN: readonly ChordQuality[] = ['maj7', 'm7', '7', 'dim7', 'm7b5', '7sus4', '6', 'm6'];
export const QUALITIES_MORE: readonly ChordQuality[] = ['maj', 'm', 'aug', 'mMaj7'];
export const TENSION_TOKENS = ['9', '13', 'b9', '#9', '#11', 'b13'] as const;
const EXTENSIONS: readonly string[] = ['9', '11', '13'];

const SHARP_TONICS = new Set(['G', 'D', 'A', 'E', 'B', 'F#', 'C#']);
/** The twelve root buttons, spelled for the chart's key. */
export const rootNamesForKey = (tonic: string): readonly string[] => (SHARP_TONICS.has(tonic) ? SHARP_NAMES : NOTE_NAMES);

export const draftFromChord = (c: Chord): ChordDraft => ({
  root: c.root, quality: c.quality, extensions: [...c.extensions], alterations: [...c.alterations], bass: c.bass ?? '',
});

export const chordFromDraft = (d: ChordDraft): Chord =>
  makeChord(d.root, d.quality, { extensions: d.extensions, alterations: d.alterations, bass: d.bass || undefined });

export const cloneDraft = (d: ChordDraft): ChordDraft => ({ ...d, extensions: [...d.extensions], alterations: [...d.alterations] });

export function hasTension(d: ChordDraft, token: string): boolean {
  return EXTENSIONS.includes(token) ? d.extensions.includes(token as ChordExtension) : d.alterations.includes(token as ChordAlteration);
}

/** Toggle one tension chip. Returns a new draft. */
export function toggleTension(d: ChordDraft, token: string): ChordDraft {
  const next = cloneDraft(d);
  if (EXTENSIONS.includes(token)) {
    const t = token as ChordExtension;
    next.extensions = next.extensions.includes(t) ? next.extensions.filter((x) => x !== t) : [...next.extensions, t];
  } else {
    const t = token as ChordAlteration;
    next.alterations = next.alterations.includes(t) ? next.alterations.filter((x) => x !== t) : [...next.alterations, t];
  }
  return next;
}

export interface RoundDraft {
  mode: SubmissionMode;
  first: ChordDraft;
  second: ChordDraft;
}

/** A fresh draft starts on the original chord in both halves; the player changes it. */
export const initialRoundDraft = (original: Chord): RoundDraft => ({
  mode: 'single', first: draftFromChord(original), second: draftFromChord(original),
});

export interface BuiltSubmission {
  submission: BarSubmission;
  /** Why the draft cannot be played at all (an unreadable chord symbol), else null. */
  problem: string | null;
}

export function submissionFromDraft(d: RoundDraft): BuiltSubmission {
  const first = chordFromDraft(d.first);
  if (d.mode === 'single') return { submission: { mode: 'single', chord: first }, problem: chordProblem(first) };
  const second = chordFromDraft(d.second);
  return { submission: { mode: 'split', firstHalf: first, secondHalf: second }, problem: chordProblem(first) ?? chordProblem(second) };
}

export const submissionLabel = (s: BarSubmission): string =>
  s.mode === 'single' ? s.chord.symbol : `${s.firstHalf.symbol} | ${s.secondHalf.symbol}`;
