import { describe, expect, it } from 'vitest';
import {
  CHORD_QUALITIES, analyzeChord, chordProblem, guideTonesOf, makeChord, parseChord, sameChord, transposeChord,
} from '../src/core/chord';
import { midiLabel, mod12, parseMidi, parsePitchClass, pcDistance, pcName } from '../src/core/pitch';
import type { ChordAlteration, ChordExtension } from '../src/core/types';
import { ch } from './helpers';

describe('pitch helpers (copied from REHARM)', () => {
  it('parses pitch classes and MIDI', () => {
    expect(parsePitchClass('Bb')).toBe(10);
    expect(parsePitchClass('F#')).toBe(6);
    expect(parsePitchClass('B♭')).toBe(10);
    expect(parsePitchClass('H')).toBeNull();
    expect(parseMidi('C4')).toBe(60);
    expect(parseMidi('Bb4')).toBe(70);
    expect(parseMidi('G#4')).toBe(68);
    expect(parseMidi('X9')).toBeNull();
    expect(midiLabel(70)).toBe('Bb4');
    expect(midiLabel(70, true)).toBe('A#4');
    expect(mod12(-1)).toBe(11);
    expect(pcName(13)).toBe('Db');
    expect(pcDistance(0, 11)).toBe(1);
    expect(pcDistance(0, 6)).toBe(6);
  });
});

describe('chord structure', () => {
  it('derives pitch classes, family and dominance', () => {
    const g7 = analyzeChord(ch('G7'));
    expect([...g7.core].sort((a, b) => a - b)).toEqual([2, 5, 7, 11]);
    expect(g7.family).toBe('dom');
    expect(g7.dominant).toBe(true);
    expect(analyzeChord(ch('G7sus4')).dominant).toBe(false); // no 3rd: not a dominant for the rules
    expect(analyzeChord(ch('Cmaj7')).family).toBe('maj');
    expect(analyzeChord(ch('C6')).family).toBe('maj');
    expect(analyzeChord(ch('Dm7')).family).toBe('min');
    expect(analyzeChord(ch('Bm7b5')).family).toBe('hd');
    expect(analyzeChord(ch('Bdim7')).family).toBe('dim');
    expect(analyzeChord(ch('Cmaj7#5')).family).toBe('other');
  });

  it('adds extensions, alterations and slash bass to the sounded pitch classes', () => {
    const c = analyzeChord(ch('Db7#11'));
    expect(c.pcs.has(7)).toBe(true); // G is the #11 of Db
    expect(c.core.has(7)).toBe(false); // ...but it is a tension, not part of the body
    expect(c.core.has(8)).toBe(true); // natural 5th (Ab) stays in the body
    const alt = analyzeChord(ch('G7#5'));
    expect(alt.core.has(3)).toBe(true); // Eb = #5 replaces the 5th
    expect(alt.core.has(2)).toBe(false);
    const slash = analyzeChord(ch('Cmaj7/E'));
    expect(slash.bass).toBe(4);
    expect(slash.pcs.has(4)).toBe(true);
    expect(analyzeChord(ch('Cmaj7')).bass).toBe(0);
  });

  it('knows guide tones', () => {
    expect(guideTonesOf(analyzeChord(ch('G7'))).sort((a, b) => a - b)).toEqual([5, 11]);
    expect(guideTonesOf(analyzeChord(ch('Dm7'))).sort((a, b) => a - b)).toEqual([0, 5]);
    expect(guideTonesOf(analyzeChord(ch('G7sus4')))).toEqual([5]); // no 3rd: only the 7th
    expect(guideTonesOf(analyzeChord(ch('C')))).toEqual([4]);
  });

  it('compares structure, not spelling', () => {
    expect(sameChord(ch('C#7'), ch('Db7'))).toBe(true);
    expect(sameChord(ch('G7'), ch('G7b9'))).toBe(false);
    expect(sameChord(ch('Cmaj7'), ch('Cmaj7/E'))).toBe(false);
  });
});

describe('chord symbols round-trip through the parser', () => {
  const extensions: ChordExtension[][] = [[], ['9'], ['11'], ['13']];
  const alterations: ChordAlteration[][] = [[], ['b9'], ['#9'], ['#11'], ['b13'], ['#5'], ['b5'], ['b9', '#11'], ['#9', 'b13']];
  for (const root of ['C', 'Db', 'F#', 'Bb', 'A']) {
    for (const quality of CHORD_QUALITIES) {
      it(`${root} ${quality}`, () => {
        for (const ext of extensions) {
          for (const alts of alterations) {
            const built = makeChord(root, quality, { extensions: ext, alterations: alts });
            const parsed = parseChord(built.symbol);
            expect(parsed, built.symbol).not.toBeNull();
            expect(sameChord(parsed!, built), built.symbol).toBe(true);
            expect(parsed!.symbol).toBe(built.symbol);
            expect(chordProblem(built)).toBeNull();
          }
        }
      });
    }
  }

  it('reads common spellings', () => {
    expect(ch('Db7#11')).toMatchObject({ root: 'Db', quality: '7', alterations: ['#11'] });
    expect(ch('Cmaj9')).toMatchObject({ quality: 'maj7', extensions: ['9'] });
    expect(ch('G13')).toMatchObject({ quality: '7', extensions: ['13'] });
    expect(ch('Dm9')).toMatchObject({ quality: 'm7', extensions: ['9'] });
    expect(ch('C')).toMatchObject({ quality: 'maj' });
    expect(ch('Cmaj7/E')).toMatchObject({ quality: 'maj7', bass: 'E' });
    expect(ch('C/C').bass).toBeUndefined();
    expect(ch('B♭m7').root).toBe('Bb');
  });

  it('rejects unknown symbols', () => {
    for (const bad of ['', 'H7', 'Cfoo', 'C7#13', 'Cmaj7/H']) expect(parseChord(bad), bad).toBeNull();
  });

  it('flags chords whose symbol does not match their structure', () => {
    expect(chordProblem({ ...ch('G7'), symbol: 'Gm7' })).toMatch(/does not match/);
    expect(chordProblem({ ...ch('G7'), symbol: 'nonsense' })).toMatch(/Cannot read/);
    expect(chordProblem({ ...ch('G7'), root: 'H' })).toMatch(/Unknown root/);
  });
});

describe('transposition', () => {
  it('respells with sharps or flats and keeps symbols valid', () => {
    expect(transposeChord(ch('Cmaj7'), 7, true).symbol).toBe('Gmaj7');
    expect(transposeChord(ch('G7'), 2, true).symbol).toBe('A7');
    expect(transposeChord(ch('Am7'), 2, true).symbol).toBe('Bm7');
    expect(transposeChord(ch('Fmaj7'), 7, true).symbol).toBe('Cmaj7');
    expect(transposeChord(ch('G7'), 8, false).symbol).toBe('Eb7');
    expect(transposeChord(ch('Db7#11'), 1, true).symbol).toBe('D7#11');
    expect(transposeChord(ch('Cmaj7/E'), 5, false).symbol).toBe('Fmaj7/A');
  });
});
