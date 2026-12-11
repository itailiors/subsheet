import { describe, expect, it } from 'vitest';
import { analyzeChord } from '../src/core/chord';
import { enumerateLegalMoves } from '../src/core/examples';
import { validateSubmission } from '../src/core/legality';
import {
  IllegalSubmissionError, chainSmoothness, colorPoints, evaluateSubmission, intervalRole, scoreSubmission, voiceLeadingBonus,
} from '../src/core/score';
import { MAX_MELODY_COLOR_BONUS, MAX_ROUND_POINTS, MAX_SESSION_POINTS, MAX_VOICE_LEADING_BONUS } from '../src/core/types';
import { PUZZLE, ch, roundOf, sampleRound, sub } from './helpers';

const info = (s: string) => analyzeChord(ch(s));
const pc = (n: string) => ({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, Bb: 10, Ab: 8, Eb: 3, Db: 1, 'F#': 6, 'C#': 1 }[n]!);

describe('constants (voice-leading bonus widened to 0-10)', () => {
  it('keeps the round total capped at 100 and the session at 500', () => {
    expect(MAX_VOICE_LEADING_BONUS).toBe(10);
    expect(MAX_MELODY_COLOR_BONUS).toBe(10);
    expect(MAX_ROUND_POINTS).toBe(100);
    expect(MAX_SESSION_POINTS).toBe(500);
  });
});

describe('colorPoints (REHARM table)', () => {
  it('rates roots plain and upper structure lush', () => {
    expect(colorPoints(info('Cmaj7'), pc('C'))).toBe(0); // root
    expect(colorPoints(info('Cmaj7'), pc('G'))).toBe(1); // 5th
    expect(colorPoints(info('Cmaj7'), pc('E'))).toBe(2); // 3rd
    expect(colorPoints(info('Cmaj7'), pc('B'))).toBe(3); // 7th
    expect(colorPoints(info('Cmaj7'), pc('D'))).toBe(4); // 9th
    expect(colorPoints(info('Cmaj7'), pc('F#'))).toBe(5); // #11
    expect(colorPoints(info('Cmaj7'), pc('A'))).toBe(4); // 13th
    expect(colorPoints(info('G7'), pc('Ab'))).toBe(4); // b9 on a dominant
    expect(colorPoints(info('Cmaj7'), pc('Db'))).toBe(0); // b9 off a dominant
    expect(colorPoints(info('G7'), pc('Bb'))).toBe(4); // #9 on a dominant
    expect(colorPoints(info('Dm7'), pc('F'))).toBe(2); // minor 3rd is a body tone
    expect(colorPoints(info('Dm7'), pc('G'))).toBe(3.5); // 11th (not in the body of Dm7)
    expect(colorPoints(info('Dm9'), pc('E'))).toBe(2.5); // 9th that is already in the chord
  });

  it('names the role of a pitch', () => {
    expect(intervalRole(info('Bb7'), pc('G'))).toBe('13th');
    expect(intervalRole(info('Bb7'), pc('E'))).toBe('#11');
    expect(intervalRole(info('G7'), pc('Ab'))).toBe('b9');
    expect(intervalRole(info('Cmaj7'), pc('E'))).toBe('3rd');
    expect(intervalRole(info('Cmaj7'), pc('B'))).toBe('7th');
    expect(intervalRole(info('Dm7'), pc('F'))).toBe('3rd');
    expect(intervalRole(info('Cmaj7'), pc('D'))).toBe('9th');
  });
});

describe('voice leading (0-10)', () => {
  it('prefers stepwise bass motion and held or stepping guide tones', () => {
    // G7 -> Cmaj7: F falls to E, B rises to C; Db7 -> Cmaj7 keeps the same guide tones with a half-step bass
    const resolve = chainSmoothness([info('G7'), info('Cmaj7')]);
    const tritone = chainSmoothness([info('Db7'), info('Cmaj7')]);
    const leap = chainSmoothness([info('F#7'), info('Cmaj7')]); // tritone bass leap
    expect(tritone).toBeGreaterThan(leap);
    expect(resolve).toBeGreaterThan(leap);
    expect(voiceLeadingBonus([info('Db7'), info('Cmaj7')])).toBeGreaterThan(voiceLeadingBonus([info('F#7'), info('Cmaj7')]));
  });

  it('stays within 0..10 and uses most of the range over every legal named move of the sample puzzle', () => {
    const seen = new Set<number>();
    for (const round of PUZZLE.rounds) {
      for (const m of enumerateLegalMoves(PUZZLE.chart, round)) {
        const v = m.score.voiceLeadingBonus;
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(10);
        expect(m.score.total).toBeLessThanOrEqual(100);
        seen.add(v);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(8); // the old 0-5 bonus clustered on 2 to 3
    expect(Math.max(...seen)).toBeGreaterThanOrEqual(9);
    expect(Math.min(...seen)).toBeLessThanOrEqual(2);
  });

  it('chains a split as [F, S, N]', () => {
    const s = scoreSubmission(PUZZLE.chart, sampleRound(3), sub('Abm7 | Db7'));
    expect(s.bassPath).toEqual(['Ab', 'Db', 'C']);
  });
});

describe('scoreSubmission', () => {
  it('adds rarity, colour and voice leading, and clamps at 100', () => {
    const s = scoreSubmission(PUZZLE.chart, sampleRound(1), sub('Fm7 | Bb7'));
    expect(s.rarityBase + s.melodyColorBonus + s.voiceLeadingBonus).toBeGreaterThan(100);
    expect(s).toMatchObject({ total: 100, clamped: true });
    const low = scoreSubmission(PUZZLE.chart, sampleRound(1), sub('Em7'));
    expect(low.clamped).toBe(false);
    expect(low.total).toBe(low.rarityBase + low.melodyColorBonus + low.voiceLeadingBonus);
  });

  it('scores a no-move chord 0 with no colour or voice-leading bonus', () => {
    const s = scoreSubmission(PUZZLE.chart, sampleRound(1), sub('Dm7'));
    expect(s).toMatchObject({ rarityBase: 0, melodyColorBonus: 0, voiceLeadingBonus: 0, total: 0, clamped: false, highlights: [] });
    expect(s.bassPath).toEqual(['D', 'A']);
  });

  it('refuses to score an illegal submission, carrying the diagnostics', () => {
    expect(() => scoreSubmission(PUZZLE.chart, sampleRound(1), sub('Fm7'))).toThrow(IllegalSubmissionError);
    try {
      scoreSubmission(PUZZLE.chart, sampleRound(3), sub('Fm7 | Bb7'));
    } catch (e) {
      expect((e as IllegalSubmissionError).validation).toMatchObject({ reason: 'unresolved-b9' });
    }
  });

  it('evaluateSubmission returns either outcome without throwing', () => {
    const bad = evaluateSubmission(PUZZLE.chart, sampleRound(1), sub('Fm7'));
    expect(bad.legal).toBe(false);
    const good = evaluateSubmission(PUZZLE.chart, sampleRound(1), sub('Em7'));
    expect(good).toMatchObject({ legal: true, validation: { legal: true } });
    if (good.legal) expect(good.score.total).toBe(scoreSubmission(PUZZLE.chart, sampleRound(1), sub('Em7')).total);
  });

  it('is deterministic and independent of the player earlier picks', () => {
    const a = scoreSubmission(PUZZLE.chart, sampleRound(3), sub('Db7'));
    const b = scoreSubmission(PUZZLE.chart, sampleRound(3), sub('Db7'));
    expect(a).toEqual(b);
  });

  it('lists highlights best first, one per coloured strong note', () => {
    const s = scoreSubmission(PUZZLE.chart, sampleRound(5), sub('Dm7 | G7'));
    const pts = s.highlights.map((h) => h.points);
    expect(pts).toEqual([...pts].sort((a, b) => b - a));
    expect(new Set(s.highlights.map((h) => h.noteId)).size).toBe(s.highlights.length);
  });

  it('works on a synthetic round (chart and round are the only inputs)', () => {
    const round = roundOf('G7', 'Cmaj7');
    const chart = { ...PUZZLE.chart, melody: PUZZLE.chart.melody.filter((n) => n.bar === 4).map((n) => ({ ...n, bar: 1 })) };
    expect(validateSubmission(chart, { ...round, targetBar: 1 }, sub('Db7')).legal).toBe(true);
  });
});
