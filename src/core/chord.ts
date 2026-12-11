/**
 * Chord structure for the engine. A SUB SHEET `Chord` (Lab shape: root, quality, extensions, alterations,
 * bass, symbol) is analysed into pitch classes and a quality family. Rules read this structure, never the
 * symbol text (spec §1.1). `parseChord` / `formatChord` keep `symbol` round-trippable.
 *
 * Divergence from the spec's reuse map: REHARM's `chords.ts` models ~45 flat-spelled chord types for a piano
 * recognizer; SUB SHEET's `Chord` already carries explicit structure, so this file derives intervals from it
 * directly (same interval tables as REHARM's CHORD_TYPES for the 13 Lab qualities).
 */
import type { Chord, ChordAlteration, ChordExtension, ChordQuality } from './types';
import { SHARP_NAMES, mod12, parsePitchClass, pcName } from './pitch';

/** maj = maj, maj7, 6 · min = m, m7, m6 · hd = m7b5 · dom = 7 · dim = dim7 · other = everything else. */
export type Family = 'maj' | 'min' | 'hd' | 'dom' | 'dim' | 'other';

const BASE_INTERVALS: Record<ChordQuality, readonly number[]> = {
  maj: [0, 4, 7],
  m: [0, 3, 7],
  maj7: [0, 4, 7, 11],
  '6': [0, 4, 7, 9],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  m6: [0, 3, 7, 9],
  mMaj7: [0, 3, 7, 11],
  m7b5: [0, 3, 6, 10],
  dim7: [0, 3, 6, 9],
  '7sus4': [0, 5, 7, 10],
  aug: [0, 4, 8],
  'maj7#5': [0, 4, 8, 11],
};

const FAMILY: Record<ChordQuality, Family> = {
  maj: 'maj', maj7: 'maj', '6': 'maj',
  m: 'min', m7: 'min', m6: 'min',
  m7b5: 'hd',
  '7': 'dom',
  dim7: 'dim',
  mMaj7: 'other', '7sus4': 'other', aug: 'other', 'maj7#5': 'other',
};

export const CHORD_QUALITIES = Object.keys(BASE_INTERVALS) as ChordQuality[];

const EXT_INTERVAL: Record<ChordExtension, number> = { '9': 2, '11': 5, '13': 9 };
const ALT_INTERVAL: Record<ChordAlteration, number> = { b9: 1, '#9': 3, '#11': 6, b13: 8, '#5': 8, b5: 6 };
const EXT_ORDER: ChordExtension[] = ['9', '11', '13'];
const ALT_ORDER: ChordAlteration[] = ['b9', '#9', 'b5', '#11', '#5', 'b13'];

export interface ChordInfo {
  chord: Chord;
  /** Pitch class of the root. */
  root: number;
  /** Pitch class of the lowest note (slash bass, else the root). */
  bass: number;
  family: Family;
  /** Quality `7` only. `7sus4` has no 3rd and is not a dominant for the rules. */
  dominant: boolean;
  /** Root, 3rd, 5th, 7th (or 6th) as pitch classes, with a #5 / b5 replacing the 5th. */
  core: ReadonlySet<number>;
  /** Intervals above the root (0..11) of every tone the chord names: body, extensions, alterations. */
  intervals: ReadonlySet<number>;
  /** Every pitch class sounded: intervals above the root plus the slash bass. */
  pcs: ReadonlySet<number>;
}

const cache = new Map<string, ChordInfo>();

/** Structure of a chord. Throws on an unparseable root, so validate untrusted input with `chordProblem` first. */
export function analyzeChord(chord: Chord): ChordInfo {
  const key = `${chord.root}|${chord.quality}|${chord.extensions.join(',')}|${chord.alterations.join(',')}|${chord.bass ?? ''}`;
  const hit = cache.get(key);
  if (hit && hit.chord.symbol === chord.symbol) return hit;
  const root = parsePitchClass(chord.root);
  if (root === null) throw new Error(`Bad chord root "${chord.root}"`);
  const bassPc = chord.bass === undefined ? root : parsePitchClass(chord.bass);
  if (bassPc === null) throw new Error(`Bad chord bass "${chord.bass}"`);
  const family = FAMILY[chord.quality];
  if (!family) throw new Error(`Bad chord quality "${chord.quality}"`);
  let body = [...BASE_INTERVALS[chord.quality]];
  // A #5 or b5 replaces the natural 5th.
  const fifthAlter = chord.alterations.find((a) => a === '#5' || a === 'b5');
  if (fifthAlter) body = body.map((i) => (i === 7 ? ALT_INTERVAL[fifthAlter] : i));
  const intervals = new Set<number>(body);
  for (const e of chord.extensions) intervals.add(EXT_INTERVAL[e]);
  for (const a of chord.alterations) intervals.add(ALT_INTERVAL[a]);
  const pcs = new Set<number>([...intervals].map((i) => mod12(root + i)));
  pcs.add(bassPc);
  const info: ChordInfo = {
    chord,
    root,
    bass: bassPc,
    family,
    dominant: family === 'dom',
    core: new Set(body.map((i) => mod12(root + i))),
    intervals: new Set([...intervals].map(mod12)),
    pcs,
  };
  cache.set(key, info);
  return info;
}

/** The pitch class of the chord's 3rd, or null (7sus4, power chords). */
export function thirdOf(info: ChordInfo): number | null {
  const iv = BASE_INTERVALS[info.chord.quality];
  if (iv.includes(4)) return mod12(info.root + 4);
  if (iv.includes(3)) return mod12(info.root + 3);
  return null;
}

/** The pitch class of the chord's 7th, or null for a triad / 6th chord. */
export function seventhOf(info: ChordInfo): number | null {
  switch (info.chord.quality) {
    case 'maj7': case 'mMaj7': case 'maj7#5': return mod12(info.root + 11);
    case '7': case 'm7': case 'm7b5': case '7sus4': return mod12(info.root + 10);
    case 'dim7': return mod12(info.root + 9);
    default: return null;
  }
}

export const guideTonesOf = (info: ChordInfo): number[] =>
  [thirdOf(info), seventhOf(info)].filter((p): p is number => p !== null);

export const hasInterval = (info: ChordInfo, semis: number): boolean => info.intervals.has(mod12(semis));

/** Structural equality: same root, quality, extensions, alterations and bass (spelling and symbol ignored). */
export function sameChord(a: Chord, b: Chord): boolean {
  const x = analyzeChord(a);
  const y = analyzeChord(b);
  return x.root === y.root && x.bass === y.bass && a.quality === b.quality &&
    [...a.extensions].sort().join() === [...b.extensions].sort().join() &&
    [...a.alterations].sort().join() === [...b.alterations].sort().join();
}

// ---------------------------------------------------------------------------
// Symbols
// ---------------------------------------------------------------------------

const QUALITY_TOKEN: Record<ChordQuality, string> = {
  maj: '', m: 'm', maj7: 'maj7', '6': '6', '7': '7', m7: 'm7', m6: 'm6', mMaj7: 'mMaj7',
  m7b5: 'm7b5', dim7: 'dim7', '7sus4': '7sus4', aug: 'aug', 'maj7#5': 'maj7#5',
};

/** Longest first, so "maj7#5" is read before "maj7" and "m7b5" before "m7". */
const QUALITY_PARSE: [string, ChordQuality][] = [
  ['maj7#5', 'maj7#5'], ['mMaj7', 'mMaj7'], ['m7b5', 'm7b5'], ['dim7', 'dim7'], ['7sus4', '7sus4'],
  ['maj7', 'maj7'], ['maj', 'maj'], ['m7', 'm7'], ['m6', 'm6'], ['aug', 'aug'], ['m', 'm'], ['6', '6'], ['7', '7'],
];

/** Qualities whose "7" is replaced by an extension in the symbol: C9, Cm11, Cmaj13. */
const EXT_BASE: Partial<Record<ChordQuality, string>> = { '7': '', m7: 'm', maj7: 'maj' };
const EXT_BASE_QUALITY: Record<string, ChordQuality> = { '': '7', m: 'm7', maj: 'maj7' };

/** Canonical display symbol of a chord's structure: "Db7#11", "Cmaj9", "Cmaj7/E". */
export function formatChord(c: Omit<Chord, 'symbol'>): string {
  const exts = EXT_ORDER.filter((e) => c.extensions.includes(e));
  const top = exts[exts.length - 1];
  const inline = top !== undefined && EXT_BASE[c.quality] !== undefined;
  // A bare triad with an alteration needs "maj" ("Cmajb9"), or "Cb9" would read as the root Cb.
  const token = c.quality === 'maj' && c.alterations.length > 0 ? 'maj' : QUALITY_TOKEN[c.quality];
  const body = inline
    ? `${EXT_BASE[c.quality]}${top}`
    : token + (top !== undefined ? `add${top}` : '');
  // "maj7" + #5 and "m7" + b5 would read back as the qualities maj7#5 and m7b5, so those two are parenthesised.
  const alts = ALT_ORDER.filter((a) => c.alterations.includes(a))
    .map((a) => (!inline && ((c.quality === 'maj7' && a === '#5') || (c.quality === 'm7' && a === 'b5')) ? `(${a})` : a))
    .join('');
  const rootPc = parsePitchClass(c.root);
  const bassPc = c.bass === undefined ? null : parsePitchClass(c.bass);
  const slash = c.bass !== undefined && bassPc !== rootPc ? `/${c.bass}` : '';
  return `${c.root}${body}${alts}${slash}`;
}

/**
 * Parse "Db7#11", "Cmaj9", "Fm7b5", "C/E". Returns null for anything outside the Lab quality set.
 * Extensions on a 7th chord replace the 7 in the symbol (C9 = quality 7 plus extension 9) and the parsed
 * chord keeps just that extension, so `parseChord(formatChord(c))` is the identity on canonical chords.
 */
export function parseChord(symbol: string): Chord | null {
  const s = symbol.trim().replace(/♭/g, 'b').replace(/♯/g, '#');
  const m = /^([A-G][b#]?)(.*)$/.exec(s);
  if (!m || parsePitchClass(m[1]!) === null) return null;
  let rest = m[2]!;
  let bass: string | undefined;
  const slash = /\/([A-G][b#]?)$/.exec(rest);
  if (slash) {
    bass = slash[1]!;
    if (parsePitchClass(bass) === null) return null;
    rest = rest.slice(0, slash.index);
  }
  let quality: ChordQuality | null = null;
  const extensions: ChordExtension[] = [];
  const ext = /^(maj|m)?(9|11|13)(?!\d)/.exec(rest);
  if (ext) {
    quality = EXT_BASE_QUALITY[ext[1] ?? '']!;
    extensions.push(ext[2] as ChordExtension);
    rest = rest.slice(ext[0].length);
  } else {
    for (const [token, q] of QUALITY_PARSE) {
      if (rest.startsWith(token)) {
        quality = q;
        rest = rest.slice(token.length);
        break;
      }
    }
    quality ??= 'maj';
  }
  const alterations: ChordAlteration[] = [];
  for (;;) {
    const add = /^add(9|11|13)/.exec(rest);
    if (add) {
      extensions.push(add[1] as ChordExtension);
      rest = rest.slice(add[0].length);
      continue;
    }
    const alt = /^(?:\((b9|#9|#11|b13|#5|b5)\)|(b9|#9|#11|b13|#5|b5))/.exec(rest);
    if (!alt) break;
    alterations.push((alt[1] ?? alt[2]) as ChordAlteration);
    rest = rest.slice(alt[0].length);
  }
  if (rest !== '') return null;
  const rootPc = parsePitchClass(m[1]!)!;
  const chord: Chord = { root: m[1]!, quality, extensions, alterations, symbol: '' };
  if (bass !== undefined && parsePitchClass(bass) !== rootPc) chord.bass = bass;
  chord.symbol = formatChord(chord);
  return chord;
}

/** Build a chord from structure; `symbol` is generated. */
export function makeChord(
  root: string,
  quality: ChordQuality,
  opts: { extensions?: ChordExtension[]; alterations?: ChordAlteration[]; bass?: string } = {},
): Chord {
  const c: Chord = { root, quality, extensions: opts.extensions ?? [], alterations: opts.alterations ?? [], symbol: '' };
  if (opts.bass !== undefined && parsePitchClass(opts.bass) !== parsePitchClass(root)) c.bass = opts.bass;
  c.symbol = formatChord(c);
  return c;
}

/** Why a chord cannot be used, or null when its structure is sound and its symbol round-trips. */
export function chordProblem(c: Chord): string | null {
  if (parsePitchClass(c.root) === null) return `Unknown root "${c.root}".`;
  if (c.bass !== undefined && parsePitchClass(c.bass) === null) return `Unknown bass "${c.bass}".`;
  if (!(c.quality in BASE_INTERVALS)) return `Unknown quality "${c.quality}".`;
  const parsed = parseChord(c.symbol);
  if (!parsed) return `Cannot read the chord symbol "${c.symbol}".`;
  if (!sameChord(parsed, c)) return `The symbol "${c.symbol}" does not match the chord's structure.`;
  return null;
}

/** Transpose a chord by semitones, respelling roots and bass with sharps or flats. */
export function transposeChord(c: Chord, semis: number, sharps: boolean): Chord {
  const spell = (n: string): string => {
    const pc = mod12((parsePitchClass(n) ?? 0) + semis);
    return sharps ? SHARP_NAMES[pc]! : pcName(pc);
  };
  const out: Chord = { ...c, root: spell(c.root), symbol: '' };
  if (c.bass !== undefined) out.bass = spell(c.bass);
  out.symbol = formatChord(out);
  return out;
}
