import { describe, expect, it } from 'vitest';
import { classifyMove } from '../src/core/classify';
import { enumerateLegalMoves, findExampleMoves } from '../src/core/examples';
import { validateSubmission } from '../src/core/legality';
import { tierRank } from '../src/core/moves';
import { PUZZLE } from './helpers';

describe('findExampleMoves', () => {
  for (const round of PUZZLE.rounds) {
    it(`R${round.index}: legal, named, one per move, ordered smooth to master`, () => {
      const ex = findExampleMoves(PUZZLE.chart, round);
      expect(ex.length).toBeGreaterThanOrEqual(3);
      expect(ex.length).toBeLessThanOrEqual(6);
      const ranks = ex.map((e) => tierRank(e.tier));
      expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
      expect(new Set(ex.map((e) => e.moveId)).size).toBe(ex.length);
      for (const e of ex) {
        expect(validateSubmission(PUZZLE.chart, round, e.submission).legal).toBe(true);
        expect(classifyMove(PUZZLE.chart, round, e.submission).moveId).toBe(e.moveId);
        expect(e.total).toBeGreaterThan(0);
        expect(e.total).toBeLessThanOrEqual(100);
      }
    });
  }

  it('honours limit, minTier and exclude, and is deterministic', () => {
    const round = PUZZLE.rounds[0]!;
    expect(findExampleMoves(PUZZLE.chart, round, { limit: 2 })).toHaveLength(2);
    const spicyUp = findExampleMoves(PUZZLE.chart, round, { minTier: 'spicy' });
    expect(spicyUp.every((e) => tierRank(e.tier) >= tierRank('spicy'))).toBe(true);
    const all = findExampleMoves(PUZZLE.chart, round);
    const skipped = findExampleMoves(PUZZLE.chart, round, { exclude: [all[0]!.moveId] });
    expect(skipped.map((e) => e.moveId)).not.toContain(all[0]!.moveId);
    expect(findExampleMoves(PUZZLE.chart, round)).toEqual(all);
  });

  it('enumerateLegalMoves yields only legal named moves, at least five per round', () => {
    for (const round of PUZZLE.rounds) {
      const moves = enumerateLegalMoves(PUZZLE.chart, round);
      expect(moves.length).toBeGreaterThanOrEqual(5);
      for (const m of moves) expect(validateSubmission(PUZZLE.chart, round, m.submission).legal).toBe(true);
    }
  });
});
