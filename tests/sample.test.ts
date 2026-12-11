import { describe, expect, it } from 'vitest';
import { classifyMove, scoreSubmission, validateSubmission } from '../src/core';
import { buildRounds } from '../src/core/rounds';
import { CHART_BANK } from '../src/data/charts';
import { PUZZLE, sampleRound, sub } from './helpers';

const label = (s: ReturnType<typeof sub>) => (s.mode === 'single' ? s.chord.symbol : `${s.firstHalf.symbol} | ${s.secondHalf.symbol}`);

describe('sample puzzle #1 "Porch Light": all 15 scored examples (docs/sample-puzzle-1.json)', () => {
  const entries = Object.entries(PUZZLE.examples!);
  it('has 5 rounds x 3 examples', () => {
    expect(entries).toHaveLength(5);
    expect(entries.flatMap(([, e]) => e)).toHaveLength(15);
  });

  for (const [roundKey, examples] of entries) {
    const round = PUZZLE.rounds[Number(roundKey) - 1]!;
    for (const ex of examples) {
      it(`R${roundKey} ${label(ex.submission)}: ${ex.expectedMoveId} ${ex.expected.total}`, () => {
        expect(validateSubmission(PUZZLE.chart, round, ex.submission).legal).toBe(true);
        const cls = classifyMove(PUZZLE.chart, round, ex.submission);
        expect(cls.moveId).toBe(ex.expectedMoveId);
        expect(cls.tier).toBe(ex.expectedTier);
        const score = scoreSubmission(PUZZLE.chart, round, ex.submission);
        expect(score).toMatchObject({
          round: round.index,
          rarityBase: ex.expected.rarityBase,
          melodyColorBonus: ex.expected.melodyColorBonus,
          voiceLeadingBonus: ex.expected.voiceLeadingBonus,
          total: ex.expected.total,
        });
      });
    }
  }

  it('the Step 1 rarity bases and melody colour (unchanged by the voice-leading widening) match the spec table', () => {
    const base: [number, string, number, number][] = [
      [1, 'Em7', 22, 2], [1, 'Bb7', 68, 10], [1, 'Fm7 | Bb7', 88, 10],
      [2, 'Fmaj7', 22, 4], [2, 'Ab7', 68, 8], [2, 'Ebm7 | Ab7', 88, 8],
      [3, 'Dm7 | G7', 30, 4], [3, 'Db7', 68, 7], [3, 'Abm7 | Db7', 88, 8],
      [4, 'Dm7', 22, 4], [4, 'Fm7', 48, 4], [4, 'Ebm7 | Ab7', 88, 10],
      [5, 'Dm7 | G7', 30, 6], [5, 'Fm7 | Bb7', 80, 6], [5, 'Emaj7 | G7', 92, 4],
    ];
    for (const [r, text, rarity, color] of base) {
      const s = scoreSubmission(PUZZLE.chart, sampleRound(r as 1 | 2 | 3 | 4 | 5), sub(text));
      expect([s.rarityBase, s.melodyColorBonus], `R${r} ${text}`).toEqual([rarity, color]);
    }
  });

  it('worked example R1 Bb7: 13th and #11 give colour 10, bass Bb to A is a half step', () => {
    const s = scoreSubmission(PUZZLE.chart, sampleRound(1), sub('Bb7'));
    expect(s.highlights.map((h) => [h.pitch, h.role, h.points])).toEqual([['E5', '#11', 5], ['G5', '13th', 4]]);
    expect(s.bassPath).toEqual(['Bb', 'A']);
  });
});

describe('Step 1 negative tests', () => {
  it('R1 Fm7 is rejected: minor 9th (E5 above Eb)', () => {
    expect(validateSubmission(PUZZLE.chart, sampleRound(1), sub('Fm7'))).toMatchObject({ legal: false, reason: 'minor-9th', offending: { pitch: 'E5', against: 'Eb' } });
  });
  it('R3 Fm7 | Bb7 is rejected: unresolved b9 (B4 against Bb7, which rises a whole step to Cmaj7)', () => {
    expect(validateSubmission(PUZZLE.chart, sampleRound(3), sub('Fm7 | Bb7'))).toMatchObject({ legal: false, reason: 'unresolved-b9', offending: { pitch: 'B4', chordSymbol: 'Bb7' } });
  });
  it('R1 Cmaj7 is rejected: unchanged', () => {
    expect(validateSubmission(PUZZLE.chart, sampleRound(1), sub('Cmaj7'))).toMatchObject({ legal: false, reason: 'unchanged' });
  });
  it('R1 Dm7 is legal but plays no named move: total 0', () => {
    expect(validateSubmission(PUZZLE.chart, sampleRound(1), sub('Dm7')).legal).toBe(true);
    const s = scoreSubmission(PUZZLE.chart, sampleRound(1), sub('Dm7'));
    expect(s.classification.moveId).toBe('none');
    expect([s.rarityBase, s.melodyColorBonus, s.voiceLeadingBonus, s.total]).toEqual([0, 0, 0, 0]);
  });
  it('Db7sus4 before Cmaj7 is not a tritone sub; Fm7 | Bb7 before Am7 is a tritone ii–V, not a backdoor', () => {
    expect(classifyMove(PUZZLE.chart, sampleRound(3), sub('Db7sus4')).moveId).toBe('none');
    expect(classifyMove(PUZZLE.chart, sampleRound(1), sub('Fm7 | Bb7')).moveId).toBe('tritone-ii-v');
  });
});

describe('bank entry #1', () => {
  it('is Porch Light with the sample puzzle rounds, built by the same round builder', () => {
    const first = CHART_BANK[0]!;
    expect(first.chart).toBe(PUZZLE.chart);
    expect(first.chart.chartId).toBe('subsheet-0001');
    expect(buildRounds(first.chart, first.roundBars)).toEqual(PUZZLE.rounds);
  });
});
