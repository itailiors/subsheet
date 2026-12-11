import { describe, expect, it } from 'vitest';
import { analyzeChord } from '../src/core/chord';
import { chartAuthoringProblems, checkedPairs, clashFor, nextBarChord, validateSubmission } from '../src/core/legality';
import { parsePitchClass } from '../src/core/pitch';
import type { ValidationResult } from '../src/core/types';
import { PUZZLE, ch, chartWithBar1, roundOf, sampleRound, sub } from './helpers';

const check = (n: 1 | 2 | 3 | 4 | 5, text: string): ValidationResult => validateSubmission(PUZZLE.chart, sampleRound(n), sub(text));

describe('clashFor (REHARM clash test plus the b9 guard)', () => {
  const pc = (n: string) => parsePitchClass(n)!;
  const clash = (chord: string, note: string, next: string | null) =>
    clashFor(analyzeChord(ch(chord)), pc(note), next ? analyzeChord(ch(next)) : null);

  it('allows chord tones, 9ths, 11ths and 13ths', () => {
    expect(clash('Cmaj7', 'G', null)).toBeNull();
    expect(clash('Cmaj7', 'D', null)).toBeNull(); // 9th
    expect(clash('Cmaj7', 'A', null)).toBeNull(); // 13th
    expect(clash('Dm7', 'E', null)).toBeNull(); // 9th
    expect(clash('Cmaj7', 'F#', null)).toBeNull(); // #11
    expect(clash('Dm7', 'G', null)).toBeNull(); // 11th
  });

  it('flags a minor 9th above any chord tone, naming the tone it rubs against', () => {
    expect(clash('Fm7', 'E', null)).toEqual({ kind: 'minor-9th', against: pc('Eb') });
    expect(clash('Cmaj7', 'F', null)).toEqual({ kind: 'minor-9th', against: pc('E') });
    expect(clash('Em7', 'F', null)).toEqual({ kind: 'minor-9th', against: pc('E') });
  });

  it('flags cross-relations: natural 3 vs #9 over a major chord, b7 vs maj7', () => {
    expect(clash('Cmaj7', 'Eb', null)).toEqual({ kind: 'cross-relation', against: pc('E') });
    expect(clash('Cmaj7', 'Bb', null)).toEqual({ kind: 'cross-relation', against: pc('B') });
  });

  it('allows #9 and b13 over a dominant, and b9 only when the dominant resolves', () => {
    expect(clash('G7', 'Bb', 'Cmaj7')).toBeNull(); // #9
    expect(clash('G7', 'Eb', 'Cmaj7')).toBeNull(); // b13
    expect(clash('G7', 'Ab', 'Cmaj7')).toBeNull(); // b9, G7 resolves down a fifth
    expect(clash('Db7', 'D', 'Cmaj7')).toBeNull(); // b9, Db7 resolves down a half step
    expect(clash('Bb7', 'B', 'Cmaj7')).toEqual({ kind: 'unresolved-b9', against: pc('Bb') }); // up a whole step
    expect(clash('G7', 'Ab', 'Dm7')).toEqual({ kind: 'unresolved-b9', against: pc('G') });
    expect(clash('G7', 'Ab', null)).toEqual({ kind: 'unresolved-b9', against: pc('G') });
  });

  it('over a diminished seventh only chord tones and the notes a whole step above are legal', () => {
    const legal = ['B', 'D', 'F', 'Ab', 'C#', 'E', 'G', 'Bb'];
    for (const n of legal) expect(clash('Bdim7', n, null), n).toBeNull();
    for (const n of ['C', 'Eb', 'Gb']) expect(clash('Bdim7', n, null), n).not.toBeNull();
  });
});

describe('validateSubmission: rejections and exact diagnostics', () => {
  it('R1 Fm7 is a minor 9th (E5 over Eb)', () => {
    expect(check(1, 'Fm7')).toEqual({
      legal: false,
      reason: 'minor-9th',
      half: 'whole',
      message: expect.stringContaining('E5'),
      offending: { noteId: 'b1n2', bar: 1, beat: 3, pitch: 'E5', against: 'Eb', chordSymbol: 'Fm7' },
    });
  });

  it('R3 Fm7 | Bb7 has an unresolved b9 in the second half (B4 on beat 4)', () => {
    expect(check(3, 'Fm7 | Bb7')).toEqual({
      legal: false,
      reason: 'unresolved-b9',
      half: 'second',
      message: expect.stringContaining('b9'),
      offending: { noteId: 'b4n3', bar: 4, beat: 4, pitch: 'B4', against: 'Bb', chordSymbol: 'Bb7' },
    });
  });

  it('rejects an unchanged chord and identical halves', () => {
    expect(check(1, 'Cmaj7')).toMatchObject({ legal: false, reason: 'unchanged', half: 'whole' });
    expect(check(1, 'Cmaj7/C')).toMatchObject({ legal: false, reason: 'unchanged' });
    expect(check(5, 'Dm7 | Dm7')).toMatchObject({ legal: false, reason: 'identical-halves' });
    expect(check(5, 'C#7 | Db7')).toMatchObject({ legal: false, reason: 'identical-halves' });
  });

  it('rejects the wrong mode for the boss round', () => {
    expect(check(5, 'Fm7')).toMatchObject({ legal: false, reason: 'mode-not-allowed' });
    expect(check(1, 'Dm7 | G7')).toMatchObject({ legal: true });
  });

  it('rejects chords that do not parse', () => {
    const bad = { ...ch('Dm7'), root: 'H' };
    expect(validateSubmission(PUZZLE.chart, sampleRound(1), { mode: 'single', chord: bad })).toMatchObject({ legal: false, reason: 'unparseable-chord' });
    const mismatched = { ...ch('Dm7'), symbol: 'Gm7' };
    expect(validateSubmission(PUZZLE.chart, sampleRound(3), { mode: 'split', firstHalf: mismatched, secondHalf: ch('G7') }))
      .toMatchObject({ legal: false, reason: 'unparseable-chord', half: 'first' });
  });

  it('accepts the sample legal submissions and counts the checked notes', () => {
    expect(check(1, 'Em7')).toEqual({ legal: true, checkedNotes: 2 }); // G5 and E5 are strong; D5 and C5 are passing
    expect(check(3, 'Dm7 | G7')).toEqual({ legal: true, checkedNotes: 3 });
  });
});

describe('strong beats vs passing tones', () => {
  const E_G = [{ beat: 1, pitch: 'E5', durationBeats: 2, weight: 'strong' as const }];

  it('a passing eighth is free in a single bar, a strong note of the same pitch is not', () => {
    const passing = chartWithBar1([...E_G, { beat: 3, pitch: 'G5', durationBeats: 1, weight: 'strong' }, { beat: 4.5, pitch: 'F5', durationBeats: 0.5, weight: 'passing' }]);
    const strong = chartWithBar1([...E_G, { beat: 3, pitch: 'G5', durationBeats: 1, weight: 'strong' }, { beat: 4.5, pitch: 'F5', durationBeats: 0.5, weight: 'strong' }]);
    const round = sampleRound(1);
    expect(validateSubmission(passing, round, sub('Em7')).legal).toBe(true); // F5 over Em7 would be a minor 9th
    expect(validateSubmission(strong, round, sub('Em7'))).toMatchObject({ legal: false, reason: 'minor-9th', offending: { pitch: 'F5', beat: 4.5 } });
  });

  it('a note starting on beat 3 of a split is always checked, even when authored passing', () => {
    const chart = chartWithBar1([
      { beat: 1, pitch: 'G5', durationBeats: 2, weight: 'strong' },
      { beat: 3, pitch: 'E5', durationBeats: 0.5, weight: 'passing' },
    ]);
    const round = sampleRound(1);
    expect(validateSubmission(chart, round, sub('Em7')).legal).toBe(true); // single: E5 is a passing tone
    expect(validateSubmission(chart, round, sub('Dm7 | Fm7'))).toMatchObject({
      legal: false, reason: 'minor-9th', half: 'second', offending: { noteId: 't2', beat: 3, against: 'Eb', chordSymbol: 'Fm7' },
    });
  });

  it('a first-half note is judged against the first chord, a second-half note against the second', () => {
    const chart = chartWithBar1([
      { beat: 1, pitch: 'F5', durationBeats: 2, weight: 'strong' },
      { beat: 3, pitch: 'B4', durationBeats: 2, weight: 'strong' },
    ]);
    const round = roundOf('Cmaj7', 'Cmaj7'); // Bb7 into Cmaj7 rises a whole step: it does not resolve
    expect(validateSubmission(chart, round, sub('Fm7 | Bb7'))).toMatchObject({ legal: false, reason: 'unresolved-b9', half: 'second', offending: { pitch: 'B4' } });
    expect(validateSubmission(chart, sampleRound(1), sub('Fm7 | Bb7')).legal).toBe(true); // but into Am7 it falls a half step: b9 is fine
    // F5 is only a problem against the first half: Em7 clashes (minor 9th over E), a chord with F in it does not
    expect(validateSubmission(chart, round, sub('Em7 | G7'))).toMatchObject({ legal: false, half: 'first', offending: { pitch: 'F5', chordSymbol: 'Em7' } });
    expect(validateSubmission(chart, round, sub('Dm7 | G7')).legal).toBe(true);
  });

  it('a sustained note that crosses beat 3 is also checked against the second chord (sustain-across-split)', () => {
    const chart = chartWithBar1([{ beat: 1, pitch: 'G5', durationBeats: 4, weight: 'strong' }]);
    const round = sampleRound(1);
    const result = validateSubmission(chart, round, sub('Fm7 | Ab7'));
    expect(result).toMatchObject({
      legal: false, reason: 'sustain-across-split', half: 'second',
      offending: { noteId: 't1', bar: 1, beat: 1, pitch: 'G5', against: 'Gb', chordSymbol: 'Ab7' },
    });
    // the same note against a second chord that holds it is fine, and against a single bar Fm7 (9th) too
    expect(validateSubmission(chart, round, sub('Fm7 | G7')).legal).toBe(true);
    expect(validateSubmission(chart, round, sub('Fm7')).legal).toBe(true);
  });

  it('counts a sustained note once in checkedNotes', () => {
    const chart = chartWithBar1([{ beat: 1, pitch: 'G5', durationBeats: 4, weight: 'strong' }]);
    expect(validateSubmission(chart, sampleRound(1), sub('Dm7 | G7'))).toEqual({ legal: true, checkedNotes: 1 });
  });

  it('exposes the checked pairs: onset chord first, then the second chord for a spanning note', () => {
    const chart = chartWithBar1([{ beat: 2, pitch: 'G5', durationBeats: 2, weight: 'strong' }]);
    const halves = [analyzeChord(ch('Dm7')), analyzeChord(ch('G7'))];
    const pairs = checkedPairs(chart.melody, halves, analyzeChord(ch('Cmaj7')));
    expect(pairs.map((p) => [p.half, p.spans])).toEqual([['first', false], ['second', true]]);
  });
});

describe('chart authoring checks', () => {
  it('the sample chart is legal under its own chords and its next-bar chord wraps', () => {
    expect(chartAuthoringProblems(PUZZLE.chart)).toEqual([]);
    expect(nextBarChord(PUZZLE.chart, 8).symbol).toBe('Cmaj7'); // wraps to bar 1
    expect(nextBarChord(PUZZLE.chart, 3).symbol).toBe('G7');
  });

  it('reports clashing originals, bad pitches and bad weights', () => {
    const bad = { ...PUZZLE.chart, melody: [
      { id: 'x1', bar: 1, beat: 1, pitch: 'F5', durationBeats: 2, weight: 'strong' as const }, // minor 9th over Cmaj7
      { id: 'x2', bar: 1, beat: 3, pitch: 'Q5', durationBeats: 1, weight: 'strong' as const },
      { id: 'x3', bar: 1, beat: 3, pitch: 'C5', durationBeats: 0.5, weight: 'passing' as const }, // passing on beat 3
      { id: 'x4', bar: 2, beat: 4, pitch: 'A4', durationBeats: 2, weight: 'strong' as const }, // runs past the bar line
    ] };
    const problems = chartAuthoringProblems(bad);
    expect(problems.some((p) => p.includes('F5 clashes with Cmaj7'))).toBe(true);
    expect(problems.some((p) => p.includes('bad pitch Q5'))).toBe(true);
    expect(problems.some((p) => p.includes('x3') && p.includes('passing'))).toBe(true);
    expect(problems.some((p) => p.includes('x4') && p.includes('bar line'))).toBe(true);
  });
});
